import { chromium, expect, type Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { db } from "../lib/db";
import { dateOf, shift } from "../lib/calendar";
import { unlink } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
async function checkDividers(page: Page, selectors: string[]) {
  for (const selector of selectors) {
    const element = page.locator(selector).first();
    await expect(element).toBeVisible();
    await expect(element).toHaveCSS("border-width", "0px");
  }
}

async function checkPaymentStates(page: Page) {
  const start = Date.now() + 3600000;
  const fixture = {
    id: "demo",
    ref: "DEMO42",
    start,
    end: start + 3600000,
    total: 300000,
    paid: 0,
    advance: 60000,
    deadline: Date.now() + 600000,
    status: "held",
    reason: "",
    accounts: [
      { method: "Easypaisa", title: "A", number: "1111" },
      { method: "JazzCash", title: "B", number: "2222" },
    ],
  };
  await page.route("**/api/track/demo", (route) =>
    route.fulfill({ json: fixture }),
  );
  await page.goto("/track/demo");
  const account = page.getByLabel("Payment account");
  await expect(page.locator(".account-row")).toContainText("1111");
  await account.selectOption("1");
  await expect(page.locator(".account-row")).toContainText("2222");
  await expect(page.locator(".account-row")).not.toContainText("1111");
  await page.locator("input[type=file]").setInputFiles("public/aqsa-192.png");
  const refresh = () => page.getByRole("button", { name: "Refresh" }).click();
  fixture.status = "correction";
  fixture.reason = "Please include the transfer ID";
  await refresh();
  await expect(page.getByText(fixture.reason)).toBeVisible();
  await expect(page.locator(".account-row")).toHaveCount(0);
  await expect(page.locator(".send-receipt")).toBeDisabled();
  await expect(page.locator("input[type=file]")).toHaveAccessibleName(
    "Choose screenshot",
  );
  fixture.status = "held";
  fixture.reason = "";
  fixture.accounts = [];
  await refresh();
  await expect(page.locator(".transfer").getByRole("alert")).toContainText(
    "Contact staff before paying",
  );
  fixture.deadline = Date.now() - 2000;
  await refresh();
  await expect(page.getByText("Time ran out")).toBeVisible();
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await expect(page.locator(".status-note")).toContainText("before rebooking");
}

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(
    url.hostname === "127.0.0.1" &&
      url.pathname === "/indoor_test" &&
      process.env.RUN_DB_TESTS === "yes" &&
      ["http://localhost:3000", "http://localhost:3001"].includes(
        process.env.AUTH_URL ?? "",
      ),
  );
  assert.equal(
    (await db.staff.count()) +
      (await db.booking.count()) +
      (await db.audit.count()) +
      (await db.receipt.count()),
    0,
  );
  const original = await db.ground.findUniqueOrThrow({ where: { id: 1 } });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    let pass = randomUUID();
    await db.staff.create({
      data: {
        login: "mobiletest",
        owner: true,
        password: await bcrypt.hash(pass, 12),
      },
    });
    await db.ground.update({ where: { id: 1 }, data: { settings: {} } });
    const context = await browser.newContext({
      baseURL: process.env.AUTH_URL,
      viewport: { width: 360, height: 780 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    // Exercise the directions fallback without relying on a third-party network.
    await page.route("https://www.google.com/maps?*", (route) => route.abort());
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const width = async () =>
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= 360),
      );
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.name));
    page.on("response", (r) => {
      if (r.status() >= 500) errors.push("HTTP " + r.status());
    });
    const owner = await browser.newPage({
      baseURL: process.env.AUTH_URL,
      viewport: { width: 360, height: 780 },
    });
    owner.setDefaultTimeout(12000);
    await owner.goto("/admin");
    await owner.getByRole("button", { name: "Use light mode" }).click();
    await owner.locator("input[name=login]").fill("mobiletest");
    await owner.locator("input[name=password]").fill(pass);
    await owner.getByRole("button", { name: "Sign in" }).click();
    await owner.getByRole("button", { name: "Set up venue" }).click();
    await expect(owner.locator("html")).toHaveAttribute("data-theme", "light");
    const section = (name: string) =>
      owner.getByRole("button", { name, exact: true });
    const status = owner.locator(".edit-status");
    await checkDividers(owner, [".section-picker"]);
    const save = section("Save settings");
    await expect(save).toBeInViewport();
    await expect(save).toBeDisabled();
    await expect(status).toContainText("Setup incomplete");
    await expect(
      owner.getByText("No opening hours", { exact: true }),
    ).toBeVisible();
    await owner.setViewportSize({ width: 1280, height: 800 });
    await expect(owner.locator(".rail-user")).toBeVisible();
    const checkToolbar = async () => {
      const fits = await owner.locator("header").evaluate((header) => {
        const bar = header.getBoundingClientRect();
        return Array.from(header.children).every((child) => {
          const bounds = child.getBoundingClientRect();
          return (
            bounds.top >= bar.top &&
            bounds.bottom <= bar.bottom &&
            bounds.right <= bar.right
          );
        });
      });
      assert.ok(fits, "Admin controls must fit inside the header");
    };
    await checkToolbar();
    await expect(owner.locator('nav [aria-current="page"]')).toHaveText(
      "Settings",
    );
    await expect(save).toBeInViewport();
    await owner.setViewportSize({ width: 360, height: 780 });
    await expect(owner.locator(".rail-user")).toBeHidden();
    await checkToolbar();
    await expect(save).toBeInViewport();
    await expect(section("Opening hours")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await owner.getByText("+ Add opening hours").click();
    await expect(save).toBeEnabled();
    await save.click();
    await expect(owner.locator("[name=start0]")).toBeFocused();
    await owner.getByLabel("24 hours").check();
    await expect(owner.locator("[name=start0]")).toHaveValue("00:00");
    await owner.getByLabel("24 hours").uncheck();
    await expect(status).toContainText("Unsaved changes");
    const fillSettings = async (values: Record<string, string>) => {
      for (const [name, value] of Object.entries(values)) {
        await owner.locator("[name=" + name + "]").fill(value);
      }
    };
    await fillSettings({ start0: "10:00", end0: "20:00" });
    await section("Prices").click();
    await expect(owner.locator("[name=advance]")).toBeInViewport();
    await section("Review changes in Opening hours").click();
    await expect(section("Opening hours")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(owner.locator("[name=start0]")).toHaveValue("10:00");
    await section("Prices").click();
    await fillSettings({
      base: "1500",
      hold: "10",
      window: "7",
      advance: "450",
    });
    owner.once("dialog", (dialog) => dialog.dismiss());
    await section("Today").click();
    await expect(status).toContainText("Unsaved changes");
    await section("Payment accounts").click();
    await owner.getByText("+ Payment account").click();
    await fillSettings({
      title0: "Test",
      number0: "PRIVATE_PAYOUT_ACCOUNT",
    });
    await section("Preview").click();
    await expect(owner.locator("[name=contact]")).toBeFocused();
    await expect(section("Indoor details")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await fillSettings({
      contact: "03001234567",
      map: "https://maps.app.goo.gl/yV2YVwqzmmWzPj9NA",
      termsen: "Test policy",
      termsur: "ٹیسٹ",
    });
    await section("Prices").click();
    await owner.getByLabel("Preview date").fill(shift(dateOf(Date.now()), 1));
    await expect(owner.locator("[name=base]")).toHaveValue("1500");
    const preview = owner.getByRole("button", { name: "Preview", exact: true });

    await preview.click();
    await expect(save).toBeVisible();
    await expect(status).toContainText("Unsaved changes");
    await owner.getByText("+ Special price").click();
    await expect(owner.locator(".review-settings")).toHaveCount(0);
    await expect(save).toBeInViewport();
    await expect(owner.locator("[name=kindr0]")).toHaveValue("rate");
    await owner.locator("[name=rater0]").fill("3000");
    await preview.click();
    await expect(owner.getByText(/Rs 3,000/).first()).toBeVisible();
    await owner
      .locator("#pricing .settings-row")
      .last()
      .getByText("Remove")
      .click();
    await expect(owner.locator(".review-settings")).toHaveCount(0);
    await expect(save).toBeInViewport();
    await owner.route(
      "**/api/admin",
      (route) => route.fulfill({ status: 409, json: { error: "conflict" } }),
      { times: 1 },
    );
    await save.click();
    await expect(status).toContainText("Couldn’t confirm save");
    await expect(owner.locator("[name=base]")).toHaveValue("1500");
    await save.click();
    await expect(status).toContainText("Saved");
    await expect(status).not.toContainText("Pending");
    await expect(status.locator(".pending-settings")).toHaveCount(0);
    await expect(save).toBeDisabled();
    await section("Opening hours").click();
    await owner.locator("#hours .settings-row").getByText("Remove").click();
    owner.once("dialog", (dialog) => dialog.dismiss());
    await save.click();
    await expect(status).toContainText("Unsaved changes");
    owner.once("dialog", (dialog) => dialog.accept());
    await save.click();
    await expect(status).toContainText("Saved");
    await section("Today").click();
    await expect(owner.getByText("Online booking is closed")).toBeVisible();
    await page.goto("/book");
    await expect(
      page.getByText("Online booking is not open yet."),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Ask on WhatsApp/ }),
    ).toBeVisible();
    await expect(page.locator("input[name=phone]")).toHaveCount(0);
    await expect(owner.locator(".slot-editor")).toHaveCount(0);
    await section("Set opening hours").click();
    await expect(section("Opening hours")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await section("+ Add opening hours").click();
    await fillSettings({ start0: "10:00", end0: "20:00" });
    await save.click();
    await expect(status).toContainText("Saved");
    await section("Manage staff").click();
    await owner.locator("#staff input[name=login]").fill("draft");
    await expect(status).toContainText("Staff form not saved");
    await section("Payment accounts").click();
    await expect(status).toContainText("Saved");
    await expect(owner.locator("[name=number0]")).toHaveValue(
      "PRIVATE_PAYOUT_ACCOUNT",
    );
    owner.once("dialog", (dialog) => dialog.accept());
    await section("Today").click();
    await expect(
      owner.getByRole("heading", { name: "Today", exact: true }),
    ).toBeVisible();
    const oldSession = await browser.newContext({
      baseURL: process.env.AUTH_URL,
      storageState: await owner.context().storageState(),
    });
    const endpoint = "/api/admin/password";
    assert.equal(
      (
        await context.request.post(endpoint, {
          headers: { Origin: new URL(process.env.AUTH_URL!).origin },
          data: {},
        })
      ).status(),
      401,
    );
    assert.equal(
      (
        await oldSession.request.post(endpoint, {
          headers: { Origin: "https://example.org" },
          data: {},
        })
      ).status(),
      403,
    );
    await section("Change password").click();
    const current = owner.locator("[name=currentPassword]");
    const next = owner.locator("[name=newPassword]");
    const confirm = owner.locator("[name=confirmPassword]");
    const savePassword = section("Save password");
    await current.fill(pass);
    await owner.keyboard.press("Escape");
    await section("Change password").click();
    await expect(current).toHaveValue("");
    await current.fill(randomUUID());
    const replacement = randomUUID();
    await next.fill(replacement);
    await confirm.fill(randomUUID());
    await savePassword.click();
    await expect(owner.getByText("New passwords do not match.")).toBeVisible();
    await confirm.fill(replacement);
    await savePassword.click();
    await expect(
      owner.getByText("Current password is incorrect."),
    ).toBeVisible();
    await current.fill(pass);
    await savePassword.click();
    await expect(owner.getByText(/Password changed/)).toBeVisible();
    assert.equal(
      (await oldSession.request.get("/api/admin?view=today")).status(),
      401,
    );
    await oldSession.close();
    pass = replacement;
    await owner.close();
    assert.equal(
      (await context.request.get("/api/admin?view=today")).status(),
      401,
    );
    assert.equal(
      (
        await context.request.post("/api/holds", {
          headers: { Origin: "https://example.org" },
          data: {},
        })
      ).status(),
      403,
    );
    assert.equal(
      (await context.request.get("/api/availability?date=2026-02-30")).status(),
      400,
    );
    await page.goto("/");
    const root = page.locator("html");
    await expect(root).toHaveAttribute("data-theme", "dark");
    await expect(
      page.getByRole("heading", { name: "How to book" }),
    ).toBeVisible();
    await button("Use light mode").click();
    await page.reload();
    await expect(root).toHaveAttribute("data-theme", "light");
    const nav = page.locator(".home-nav");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(root).toHaveCSS("scroll-behavior", "smooth");
    async function visitSection(id: string) {
      const link = nav.locator(`a[href="#${id}"]`);
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "location");
      await expect
        .poll(() =>
          page.evaluate((id) => {
            const header = document
              .querySelector("header")!
              .getBoundingClientRect();
            const section = document
              .getElementById(id)!
              .getBoundingClientRect();
            const gap = section.top - header.bottom;
            const bottom =
              window.scrollY + window.innerHeight >=
              document.documentElement.scrollHeight - 2;
            return (
              location.hash === "#" + id &&
              Math.abs(header.top) < 1 &&
              gap >= -1 &&
              section.top < window.innerHeight &&
              (gap <= 18 || bottom)
            );
          }, id),
        )
        .toBe(true);
    }
    const back = page.getByRole("link", { name: "Back to top" });
    await expect(back).toBeHidden();
    await visitSection("guide");
    await expect(back).toHaveCSS("position", "fixed");
    await expect(back).toBeInViewport({ ratio: 1 });
    const dockLink = await page.locator(".booking-dock a").boundingBox();
    const arrow = await back.boundingBox();
    assert.ok(arrow && dockLink && arrow.x >= dockLink.x + dockLink.width);
    assert.ok(
      Math.abs(
        dockLink.x + dockLink.width / 2 - page.viewportSize()!.width / 2,
      ) < 2,
    );
    await visitSection("visit");
    const footer = page.locator("#visit");
    await expect(footer.locator(".scroll-top")).toHaveCount(0);
    const map = footer.locator("iframe");
    const actions = footer.locator(".venue-actions a");
    await expect(actions).toHaveCount(2);
    await expect(footer.locator("address")).toHaveCount(0);
    const checkFooter = async (mobile: boolean) => {
      await checkDividers(page, [
        ".site-header",
        ".home-nav",
        ".home-times",
        ".booking-dock",
        ".venue-footer",
        ".venue-base",
        ".venue-actions a",
        ".venue-map",
      ]);
      await expect(page.locator(".home-nav [aria-current]")).toHaveCSS(
        "font-weight",
        "750",
      );
      const connector = await page
        .locator("#guide li")
        .first()
        .evaluate((el) => getComputedStyle(el, "::after").content);
      assert.equal(connector, "none");
      const brand = await footer.locator(".site-brand").boundingBox();
      const icons = await footer.locator(".venue-actions").boundingBox();
      assert.ok(brand && icons && icons.y >= brand.y + brand.height);
      if (mobile)
        assert.ok(
          Math.abs(brand.x + brand.width / 2 - icons.x - icons.width / 2) < 2,
        );
      if (mobile) {
        for (const item of await footer.locator(".venue-base > *").all()) {
          const bounds = await item.boundingBox();
          assert.ok(
            bounds &&
              Math.abs(
                bounds.x + bounds.width / 2 - page.viewportSize()!.width / 2,
              ) < 2,
          );
        }
      }
      for (const link of await footer.locator(".venue-actions a").all()) {
        await expect(link).toHaveText("");
        await expect(link).toHaveAccessibleName(/.+/);
        await expect(link.locator("svg")).toBeVisible();
        const size = await link.boundingBox();
        assert.ok(size && size.width >= 44 && size.height >= 44);
      }
    };
    await checkFooter(true);
    // Exercise the mismatched pixel density without contacting either map service.
    const phone = await context.newPage();
    try {
      await phone.setViewportSize({ width: 440, height: 958 });
      await phone.addInitScript(() =>
        Object.defineProperty(window, "devicePixelRatio", { value: 2 }),
      );
      await phone.route("https://www.google.com/maps?*", (route) =>
        route.abort(),
      );
      let failTiles = false;
      await phone.route("https://tile.openstreetmap.org/**", (route) =>
        failTiles
          ? route.abort()
          : route.fulfill({ path: "public/aqsa-192.png" }),
      );
      await phone.goto("/#visit", { waitUntil: "domcontentloaded" });
      const preview = phone.locator(".map-directions");
      await expect(preview).toHaveAttribute(
        "href",
        "https://maps.app.goo.gl/yV2YVwqzmmWzPj9NA",
      );
      await expect(preview.locator("img")).toHaveCount(2);
      await expect(phone.locator(".map-credit")).toBeVisible();
      for (const w of [440, 320, 760]) {
        await phone.setViewportSize({ width: w, height: 958 });
        for (const selector of [".booking-dock a", ".map-marker"]) {
          const box = await phone.locator(selector).boundingBox();
          assert.ok(box && Math.abs(box.x + box.width / 2 - w / 2) < 2);
        }
        // Measure both rectangles in the same frame while the anchor scroll settles.
        await expect
          .poll(() =>
            preview.evaluate((el) => {
              const frame = el.getBoundingClientRect();
              const tiles = el
                .querySelector(".map-tiles")
                ?.getBoundingClientRect();
              return (
                !!tiles &&
                tiles.left <= frame.left &&
                tiles.top <= frame.top &&
                tiles.right >= frame.right &&
                tiles.bottom >= frame.bottom
              );
            }),
          )
          .toBe(true);
      }
      failTiles = true;
      await phone.reload({ waitUntil: "domcontentloaded" });
      await preview.scrollIntoViewIfNeeded();
      await expect(preview).toHaveText("Directions on Google Maps");
    } finally {
      await phone.close();
    }
    await expect(map).toHaveAttribute("loading", "lazy");
    await expect(map).toHaveAttribute(
      "src",
      "https://www.google.com/maps?output=embed&z=16&hl=en&q=24.9780309%2C67.0820572",
    );
    await expect(
      footer.getByRole("link", { name: /Directions/ }),
    ).toHaveAttribute("href", "https://maps.app.goo.gl/yV2YVwqzmmWzPj9NA");
    await expect(
      footer.getByRole("link", { name: "Admin", exact: true }),
    ).toHaveAttribute("href", "/admin");
    await expect(
      footer.getByRole("link", { name: /^WhatsApp/ }),
    ).toHaveAttribute("href", /^https:\/\/wa\.me\//);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(root).toHaveCSS("scroll-behavior", "auto");
    await expect(back).toHaveText("");
    await expect(back.locator("svg")).toBeVisible();
    await expect(back).toHaveCSS("width", "44px");
    await expect(back).toHaveCSS("height", "44px");
    await expect(back).toHaveCSS("border-radius", "50%");
    await back.scrollIntoViewIfNeeded();
    await expect(back).toBeInViewport({ ratio: 0.95 });
    await back.click();
    await expect(back).toBeHidden();
    await expect(page).toHaveURL(/#top$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(nav.locator("[aria-current]")).toHaveText("Home");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const guide = page.locator("#guide ol");
    await expect(guide.locator("li")).toHaveCount(4);
    await expect(guide.locator("svg[aria-hidden=true]")).toHaveCount(4);
    await expect(guide.locator("h3")).toHaveText([
      /Pick a time/,
      /Reserve your slot/,
      /Pay the advance/,
      /Check your booking/,
    ]);
    const requestTime = button("Request another time");
    await requestTime.click();
    const modal = page.getByRole("dialog");
    await expect(
      modal.getByRole("button", { name: "Continue to WhatsApp" }),
    ).toBeDisabled();
    await modal.getByLabel("Start time").fill("00:00");
    await expect(modal.getByRole("alert")).toContainText("future");
    await modal.getByRole("button", { name: "Close" }).click();
    const nextDate = shift(dateOf(Date.now()), 1);
    const dateSelector = page.getByLabel("Choose date", { exact: true });
    await visitSection("slots");
    await expect(page.locator("#slots")).toBeInViewport();
    await button("Tomorrow").click();
    await expect(dateSelector).toHaveValue(nextDate);
    const times = page.locator(".home-slots a");
    await expect(times).toHaveCount(4);
    await expect(times.first()).toContainText("Rs 1,500");
    await expect(page.locator(".slot-caption strong")).toHaveText(
      "Rs 1,500 per slot",
    );
    await expect(times.locator(".time-price")).toHaveCount(0);
    await expect(page.locator(".opening-line a")).toContainText("See all 10");
    await expect(times.first()).toHaveAccessibleName(
      /Choose.*10:00 AM.*Ends at 11:00 AM/,
    );
    const bands = page.locator(".time-bands button");
    await expect(bands.locator("strong")).toHaveText(["0", "2", "6", "2"]);
    await expect(bands.first()).toBeDisabled();
    await page.setViewportSize({ width: 840, height: 780 });
    await expect
      .poll(() =>
        bands.evaluateAll((items) =>
          items.every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
      )
      .toBe(true);
    await page.setViewportSize({ width: 360, height: 780 });
    await bands.nth(2).click();
    await expect(times).toHaveCount(6);
    await expect(times.first()).toContainText("12:00 PM");
    await expect(times.last()).toContainText("5:00 PM");
    await bands.nth(3).click();
    await expect(times).toHaveCount(2);
    await expect(times.first()).toContainText("6:00 PM");
    await button("Clear filter").click();
    await expect(times).toHaveCount(4);
    await bands.nth(1).click();
    await expect(times).toHaveCount(2);
    await bands.nth(1).click();
    await expect(times).toHaveCount(4);
    await expect(page.locator(".hero-actions a")).toHaveAttribute(
      "href",
      "/book?date=" + nextDate,
    );
    await expect(page.locator(".hero-actions svg text")).toHaveText(
      String(Number(nextDate.slice(-2))),
    );
    await expect(page.locator(".hero-actions a")).toHaveAccessibleName(
      /See times for/,
    );
    await expect(page.locator(".booking-dock a")).toHaveAttribute(
      "href",
      "/book?date=" + nextDate,
    );
    await expect(page.locator(".opening-line a")).toHaveAttribute(
      "href",
      "/book?date=" + nextDate,
    );
    await requestTime.click();
    await expect(modal.locator("input[type=date]")).toHaveValue(nextDate);
    await page.keyboard.press("Escape");
    const unavailable = shift(nextDate, 1),
      following = shift(unavailable, 1);
    await page.route(
      "**/api/availability?next=1&date=" + unavailable,
      (route) => route.fulfill({ json: { slots: [], next: following } }),
      { times: 1 },
    );
    await dateSelector.fill(unavailable);
    await expect(times).toHaveCount(0);
    await expect(bands).toHaveCount(0);
    await page.route(
      "**/api/availability?next=1&date=" + following,
      (route) => route.fulfill({ status: 429, json: { error: "slow" } }),
      { times: 1 },
    );
    await page.getByRole("button", { name: /Next available/ }).click();
    await expect(dateSelector).toHaveValue(following);
    await button("Try again").click();
    await expect(times.first()).toBeVisible();
    await times.first().click();
    await expect(dateSelector).toHaveValue(following);
    await expect(page.locator("button.slot[aria-pressed=true]")).toHaveCount(1);
    await expect(button("Enter details")).toBeVisible();
    await button("Enter details").click();
    await expect(page.locator(".payment-split")).toBeVisible();
    await page.goto("/");
    await button("Today").click();
    await expect(dateSelector).toHaveValue(dateOf(Date.now()));
    const hero = page.locator(".hero img");
    await expect(hero).toHaveAttribute("src", "/indoor-sports.webp");
    await expect(page.locator(".hero h1")).toHaveText("Book an indoor slot");
    await expect(page.locator(".sport-tag")).toHaveText(
      "Cricket · Football · Futsal",
    );
    await expect(hero).toHaveCSS("object-position", "50% 50%");
    await expect
      .poll(() => hero.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator(".hero h1")).toBeInViewport();
    await visitSection("guide");
    await visitSection("visit");
    await checkFooter(false);
    await nav.getByText("Home", { exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    const checkHero = async () => {
      const action = page.locator(".hero-actions a");
      await expect(action).toBeInViewport();
      const size = await action.boundingBox();
      assert.ok(
        size && size.height >= 44 && size.width < page.viewportSize()!.width,
      );
      await expect(action.locator("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      const photo = await hero.boundingBox(),
        copy = await page.locator(".hero-copy").boundingBox();
      assert.ok(photo && copy);
      assert.ok(
        photo.x >= copy.x + copy.width ||
          copy.x >= photo.x + photo.width ||
          copy.y >= photo.y + photo.height,
        "Booking controls must stay clear of the photograph",
      );
    };
    await checkHero();
    await page.setViewportSize({ width: 360, height: 780 });
    assert.ok(!(await page.content()).includes("PRIVATE_PAYOUT_ACCOUNT"));
    await width();
    await checkHero();
    await button("اردو").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(root).toHaveAttribute("data-theme", "light");
    await width();
    await page.setViewportSize({ width: 320, height: 780 });
    await expect(page.locator("header > a")).toHaveText("اقصیٰ انڈور گیمز");
    await expect(map).toHaveAttribute("src", /&hl=ur&/);
    await checkFooter(true);
    await expect(page.locator(".sport-tag")).toHaveText(
      "کرکٹ · فٹ بال · فٹسال",
    );
    await expect(page.locator(".hero h1")).toHaveText("انڈور سلاٹ بک کریں");
    await checkHero();
    await button("اپنی پسند کا وقت مانگیں").click();
    await expect(modal).toBeVisible();
    assert.ok(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await modal.locator("input[type=time]").first().fill("23:40");
    assert.ok(
      await modal
        .locator("input[type=time]")
        .evaluateAll(
          (inputs) =>
            inputs.length === 2 && inputs.every((el) => el.clientWidth >= 140),
        ),
    );
    await page.keyboard.press("Escape");
    expect(
      await page
        .locator("header")
        .evaluate((el) => el.getBoundingClientRect().height),
    ).toBeLessThan(100);
    await page.setViewportSize({ width: 360, height: 780 });
    await button("English").click();
    await button("Use dark mode").click();
    await expect(root).toHaveAttribute("data-theme", "dark");
    // Wait for the initial live schedule before editing the server-rendered date.
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/availability?") && r.ok(),
      ),
      page
        .getByRole("link", { name: /See available times/ })
        .first()
        .click(),
    ]);
    const tomorrow = shift(dateOf(Date.now()), 1);
    const activeStep = page.locator(".progress [aria-current=step]");
    await expect(activeStep).toContainText("Time");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("date=" + tomorrow)),
      page.locator("input[type=date]").fill(tomorrow),
    ]);
    await requestTime.click();
    await expect(modal.locator("input[type=date]")).toHaveValue(tomorrow);
    const preferred = modal.getByLabel("Start time"),
      until = modal.getByLabel("End time");
    await preferred.fill("05:40");
    await expect(until).toHaveValue("06:40");
    const draftRequest = async () =>
      new URL((await modal.getByRole("link").getAttribute("href"))!);
    const customMessage = await draftRequest();
    assert.equal(customMessage.origin, "https://wa.me");
    assert.equal(customMessage.pathname, "/923001234567");
    assert.ok(
      customMessage.searchParams
        .get("text")
        ?.includes(tomorrow + " · 5:40 AM – 6:40 AM"),
    );
    await until.fill("05:40");
    await expect(modal.getByRole("alert")).toContainText("different end time");
    await expect(modal.getByRole("link")).toHaveCount(0);
    await preferred.fill("23:40");
    assert.ok(
      (await draftRequest()).searchParams
        .get("text")
        ?.includes(shift(tomorrow, 1) + " 12:40 AM"),
    );
    await expect(modal.getByText("Ends the next day")).toBeVisible();
    await width();
    await page.keyboard.press("Escape");
    await expect(modal).toHaveCount(0);
    assert.equal(await db.booking.count(), 0);
    const schedule = page.locator(".visitor-slots");
    await checkDividers(page, [".date-options", ".period-row"]);
    await expect(schedule.locator(".slot:enabled").first()).toHaveCSS(
      "border-top-width",
      "1px",
    );
    await expect(schedule.locator(".time-legend strong")).toHaveText(
      "Rs 1,500 per slot",
    );
    await expect(schedule.locator(".time-price")).toHaveCount(0);
    const starts = schedule.locator("button.slot:enabled");
    await expect(starts.first()).toHaveAccessibleName(
      /10:00 AM.*Rs 1,500.*11:00 AM.*Available/,
    );
    await starts.last().click();
    await expect(schedule.locator(".time-legend")).toContainText(
      "No later slot can be added",
    );
    await button("Clear").click();
    await starts.nth(1).click();
    await expect(schedule.locator(".time-legend")).toContainText(
      "Add 12:00 PM to play longer",
    );
    await starts.nth(2).click();
    await expect(
      schedule.locator(".period-row:has([aria-pressed=true])"),
    ).toHaveCount(2);
    await expect(page.locator(".selection-bar")).toContainText(
      "11:00 AM – 1:00 PM",
    );
    await button("Clear").click();
    await page.locator("button.slot:enabled").first().click();
    await expect(button("Enter details")).toBeInViewport();
    await expect(page.locator(".selection-bar")).toContainText("Rs 450");
    await page.locator("button.slot:enabled").nth(1).click();
    await expect(page.locator(".selection-bar")).toContainText("Rs 3,000");
    await page.locator("button.slot:enabled").nth(4).click();
    await expect(page.locator("button.slot[aria-pressed=true]")).toHaveCount(1);
    await expect(page.locator(".selection-bar")).toContainText("Rs 1,500");
    await expect(page.locator(".selection-undo")).toContainText("Time changed");
    await button("Undo").click();
    await expect(page.locator(".selection-bar")).toContainText("Rs 3,000");
    await expect(button("Undo")).toHaveCount(0);
    await button("Clear").click();
    await expect(button("Enter details")).toHaveCount(0);
    await button("Undo").click();
    await expect(page.locator("button.slot[aria-pressed=true]")).toHaveCount(2);
    await button("Clear").click();
    await page.locator("button.slot:enabled").first().click();
    await button("Enter details").click();
    await expect(activeStep).toContainText("Details");
    await expect(page.locator(".quote .payment-split span")).toHaveAttribute(
      "style",
      /width:\s*30%/,
    );
    await expect(page.locator(".quote dd")).toHaveText([
      "Rs 1,500",
      "Rs 450",
      "Rs 1,050",
    ]);
    await page.getByText("Cancellation policy").click();
    await expect(page.getByText("Test policy")).toBeVisible();
    await page.getByText("Cancellation policy").click();
    await page.locator("input[name=name]").fill("Mobile guest");
    await page.locator("input[name=phone]").fill("123");
    await expect(button("Continue to payment")).toBeInViewport();
    await button("Continue to payment").click();
    await expect(page.locator("input[name=phone]")).toBeFocused();
    await page.locator("input[name=phone]").fill("03001234567");
    await button("Edit time").click();
    await expect(activeStep).toContainText("Time");
    await button("Enter details").click();
    await expect(page.locator("input[name=name]")).toHaveValue("Mobile guest");
    await page.goBack();
    await expect(activeStep).toContainText("Time");
    await button("Enter details").click();
    await expect(page.locator("input[name=phone]")).toHaveValue("03001234567");
    await button("اردو").click();
    await expect(activeStep).toContainText("تفصیل");
    await width();
    await button("English").click();
    await width();
    await button("Continue to payment").click();
    await page.waitForURL("**/track/*");
    const trackingUrl = page.url();
    await expect(activeStep).toContainText("Payment");
    await expect(page.locator(".payment-split")).toHaveCount(0);
    await expect(button("Copy booking link")).toBeInViewport();
    await context.grantPermissions(["clipboard-write", "clipboard-read"]);
    await button("Copy booking link").click();
    await expect(button("Copied ✓")).toBeVisible();
    assert.ok(
      await page.evaluate(
        async () => (await navigator.clipboard.readText()) === location.href,
      ),
    );
    await expect(page.getByRole("timer")).toBeVisible();
    await width();
    await expect(
      page.getByText("Test", { exact: false }).first(),
    ).toBeVisible();
    const file = page.locator("input[type=file]");
    await expect(file).toHaveAccessibleName("Choose screenshot");
    await expect(page.locator(".receipt-picker")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".cost-details .costs")).toBeHidden();
    await page.locator(".cost-details summary").click();
    await expect(page.locator(".cost-details .costs")).toBeVisible();
    await page.locator(".cost-details summary").click();
    await expect(page.locator(".send-receipt")).toBeDisabled();
    await expect(button("Send receipt")).toBeHidden();
    await file.setInputFiles({
      name: "empty.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(0),
    });
    await expect(page.locator("form [role=alert]")).toBeVisible();
    await expect(page.locator(".send-receipt")).toBeDisabled();
    await expect(button("Send receipt")).toBeHidden();
    await file.setInputFiles({
      name: "bad.png",
      mimeType: "image/png",
      buffer: Buffer.from("test"),
    });
    await button("Send receipt").click();
    await expect(page.locator("form [role=alert]")).toBeVisible();
    await file.setInputFiles("public/aqsa-192.png");
    await expect(page.getByText(/Ready to send/)).toBeVisible();
    await expect(file).toHaveAccessibleName("Change screenshot");
    await expect(button("Send receipt")).toBeInViewport({ ratio: 1 });
    await button("Send receipt").click();
    await expect(page.getByText("Payment under review")).toBeVisible();
    await expect(activeStep).toContainText("Status");
    await expect(page.locator(".private-link .primary")).toBeInViewport();
    await expect(button("Copy booking link")).toBeVisible();
    await expect(page.locator(".account-row")).toHaveCount(0);
    await expect(page.locator(".status-note")).toContainText("Don’t pay again");
    await expect(button("Send receipt")).toHaveCount(0);
    const proof = await db.proof.findFirstOrThrow();
    assert.equal(
      (await context.request.get("/api/admin/proof/" + proof.id)).status(),
      401,
    );
    assert.ok(
      !(await page.content()).includes("PRIVATE_PAYOUT_ACCOUNT") ||
        !(await page.getByText("PRIVATE_PAYOUT_ACCOUNT").count()),
    );
    await width();
    await page.goto("/admin");
    await page.locator("input[name=login]").fill("mobiletest");
    await page.locator("input[name=password]").fill(pass);
    await button("Sign in").click();
    await expect(button("Today")).toBeVisible();
    await expect(page.getByText(/Mobile guest/)).toBeVisible();
    await page.locator('[data-key="review"]').click();
    await expect(page.locator('[data-key="review"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByText(/Mobile guest/)).toBeVisible();
    await button("Show all").click();
    await expect(page.locator('[data-key="review"]')).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await width();
    page.on("dialog", (d) => d.accept());
    const guestRow = page.getByRole("button", { name: /Mobile guest/ });
    await expect(guestRow).toHaveAttribute("aria-expanded", "false");
    await expect(button("Confirm payment & booking")).toHaveCount(0);
    await guestRow.click();
    await expect(guestRow).toHaveAttribute("aria-expanded", "true");
    await width();
    await guestRow.click();
    await expect(button("Confirm payment & booking")).toHaveCount(0);
    await guestRow.click();
    await button("Confirm payment & booking").click();
    await expect(page.getByText("Saved")).toBeVisible();
    await expect(page.locator(".action-result")).toContainText(
      "Payment verified and booking confirmed",
    );
    await button("Dismiss").click();
    await expect(page.locator(".action-result")).toHaveCount(0);
    const receipt = await context.newPage();
    await receipt.goto(trackingUrl);
    await expect(
      receipt.getByRole("heading", { name: "Confirmed", exact: true }),
    ).toBeVisible();
    await expect(receipt.getByText("Due on arrival")).toBeVisible();
    await expect(receipt.locator(".payment-split span")).toHaveAttribute(
      "style",
      /width:\s*30%/,
    );
    await expect(receipt.locator("input[type=file]")).toHaveCount(0);
    await checkPaymentStates(receipt);
    await receipt.close();
    await button("Calendar").click();
    const regular = page.getByText("Regular bookings", { exact: true });
    await expect(regular).toBeVisible();
    await regular.click();
    const repeat = page.locator("details[open]").filter({ has: regular });
    await expect(repeat.getByLabel("End date")).toBeVisible();
    await expect(repeat.locator("[name=days]")).toHaveCount(7);
    const duration = repeat.getByLabel("How long each time?");
    await duration.selectOption({ label: "2 hours" });
    await expect(duration).toHaveValue("2");
    const billing = repeat.getByLabel("Payment schedule");
    await expect(billing).toHaveValue("visit");
    await billing.selectOption({ label: "Monthly" });
    const skipDates = repeat.getByLabel("Dates to skip (optional)");
    await expect(skipDates).toBeVisible();
    await repeat.getByLabel("Name", { exact: true }).fill("Weekly customer");
    await repeat.getByLabel("WhatsApp number").fill("03001234567");
    await repeat.getByLabel("Start date").fill(tomorrow);
    await repeat.getByLabel("End date").fill(tomorrow);
    await repeat
      .locator("[name=days]")
      .nth(new Date(tomorrow).getUTCDay())
      .check();
    const weeklyStart = repeat.getByLabel("Start time");
    await weeklyStart.fill("10:00");
    const checkDates = button("Check dates & prices");
    await checkDates.click();
    await expect(repeat.getByText(/Time unavailable/)).toBeVisible();
    await expect(button("Book these dates · Rs 0")).toBeDisabled();
    await weeklyStart.fill("14:00");
    await checkDates.click();
    await expect(button("Book these dates · Rs 3,000")).toBeEnabled();
    await skipDates.fill(tomorrow);
    await expect(repeat.locator("article")).toHaveCount(0);
    await width();
    await button("اردو").click();
    await expect(page.getByText("باقاعدہ بکنگ", { exact: true })).toBeVisible();
    await expect(page.locator("select[name=monthly]")).toHaveValue("monthly");
    await width();
    await button("English").click();
    await regular.click();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("date=" + tomorrow)),
      page.getByLabel("Date", { exact: true }).fill(tomorrow),
    ]);
    await expect(page.getByText(/Mobile guest/)).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator(".booking-head")).toBeVisible();
    await guestRow.click();
    await expect(button("New link for WhatsApp")).toBeVisible();
    await page.setViewportSize({ width: 360, height: 780 });
    await expect(page.locator(".booking-head")).toBeHidden();
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("view=calendar") && r.request().method() === "GET",
      ),
      button("New link for WhatsApp").click(),
    ]);
    const draft = page.getByRole("link", { name: "Open WhatsApp" });
    await expect(draft).toBeVisible();
    const target = new URL((await draft.getAttribute("href"))!);
    assert.equal(target.host, "wa.me");
    assert.equal(target.pathname, "/923001234567");
    assert.ok(target.searchParams.get("text")?.includes("/track/"));
    await expect(page.locator(".slot-grid")).toBeVisible();
    await page.getByText("Add booking or block time").click();
    await expect(page.locator(".slot-grid")).toBeHidden();
    await page.getByText("Add booking or block time").click();
    await page
      .locator("button.slot")
      .filter({ hasText: "Available" })
      .first()
      .click();
    await page
      .getByRole("textbox", { name: "Name", exact: true })
      .fill("Phone booking");
    await page
      .getByRole("textbox", { name: "WhatsApp number" })
      .fill("+923009876543");
    await button("Save booking").click();
    await expect(page.getByText(/Phone booking/)).toBeVisible();
    await button("Set exact time").click();
    const hours = page.locator(".custom-hours input");
    await hours.first().fill("10:40");
    await expect(page.getByText(/Time unavailable/)).toBeVisible();
    await hours.first().fill("17:40");
    await expect(hours.last()).toHaveValue("18:40");
    await expect(page.locator(".custom-quote")).toContainText("Rs 1,500");
    await hours.last().fill("19:10");
    await expect(page.locator(".custom-quote")).toContainText("Rs 2,250");
    const exact = page.locator(".custom-booking");
    await exact.getByLabel("Change price").check();
    await exact.getByLabel("Final price (Rs)").fill("2000");
    await expect(exact.locator("[name=amount]")).toHaveValue("450");
    await exact.locator("[name=name]").fill("Custom guest");
    await exact.locator("[name=phone]").fill("03001234567");
    await exact.locator("[name=reason]").fill("Owner discount");
    await width();
    await button("Save booking").click();
    await expect(page.getByText(/Custom guest/)).toBeVisible();
    await expect(page.locator(".slot-grid")).toBeVisible();
    await button("Bookings").click();
    await button("Next day").click();
    await expect(page.getByLabel("Date", { exact: true })).toHaveValue(
      tomorrow,
    );
    await button("Previous day").click();
    await page.locator("[name=search]").fill("no row expected");
    await button("Show results").click();
    await button("Clear filters").click();
    await expect(page.locator("[name=search]")).toHaveValue("");
    await button("Reports").click();
    await expect(page.getByText("Total received")).toBeVisible();
    await expect(page.locator(".report-grid article").first()).toContainText(
      "Net after deductions",
    );
    await expect(page.locator(".receipt-row").first()).toBeVisible();
    await expect(page.locator(".payment-chart .gross").first()).toBeVisible();
    await width();
    await button("Settings").click();
    await expect(button("Opening hours")).toBeVisible();
    await button("Payment accounts").click();
    await expect(page.locator("[name=title0]")).toBeVisible();
    await button("Prices").click();
    await expect(page.locator("[name=base]")).toHaveValue("1500");
    await button("Opening hours").click();
    await button("+ Break").click();
    await expect(page.locator("[name=kind1]")).toHaveValue("break");
    await width();
    const cached = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      return (await (await caches.open("aqsa-static-v1")).keys()).map(
        (r) => new URL(r.url).pathname,
      );
    });
    assert.deepEqual(cached.sort(), [
      "/aqsa-192.png",
      "/aqsa-512.png",
      "/offline.html",
    ]);
    await context.setOffline(true);
    await expect(page.getByText("Reconnect to continue")).toBeVisible();
    await expect(button("Today")).toBeDisabled();
    await page.reload();
    await expect(page.getByText(/Reconnect to continue/)).toBeVisible();
    assert.deepEqual(errors, []);
    console.log(
      "Mobile checkout, upload retry, staff verification, navigation and offline checks passed",
    );
  } finally {
    await browser.close();
    for (const p of await db.proof.findMany())
      await unlink(join(process.env.PROOF_DIR!, p.id + ".webp")).catch(
        () => {},
      );
    await db.$transaction([
      db.allocation.deleteMany(),
      db.receipt.deleteMany(),
      db.proof.deleteMany(),
      db.booking.deleteMany(),
      db.audit.deleteMany(),
      db.staff.deleteMany(),
      db.throttle.deleteMany(),
      db.ground.update({
        where: { id: 1 },
        data: { settings: original.settings as object },
      }),
    ]);
  }
}
main()
  .catch((e) => {
    console.error(
      (e instanceof Error ? (e.stack ?? e.message) : String(e))
        .replace(/track\/[\w-]+/g, "track/[private]")
        .slice(0, 500),
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
