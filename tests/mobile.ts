import { chromium, expect } from "@playwright/test";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { db } from "../lib/db";
import { dateOf, shift } from "../lib/calendar";
import { unlink } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(
    url.hostname === "127.0.0.1" &&
      url.pathname === "/indoor_test" &&
      process.env.RUN_DB_TESTS === "yes" &&
      process.env.AUTH_URL === "http://localhost:3000",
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
    const pass = randomUUID();
    await db.staff.create({
      data: {
        login: "mobiletest",
        owner: true,
        password: await bcrypt.hash(pass, 12),
      },
    });
    await db.ground.update({
      where: { id: 1 },
      data: {
        settings: {
          base: 150000,
          advance: 30,
          percent: true,
          hold: 10,
          window: 7,
          length: 60,
          closed: [],
          rules: [{ on: "*", kind: "open", start: 600, end: 1200 }],
          accounts: [
            { method: "Bank", title: "Test", number: "PRIVATE_PAYOUT_ACCOUNT" },
          ],
          contact: "03001234567",
          terms: { en: "Test policy", ur: "ٹیسٹ" },
          gallery: [],
        },
      },
    });
    const context = await browser.newContext({
      baseURL: process.env.AUTH_URL,
      viewport: { width: 360, height: 780 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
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
    await page.goto("/");
    assert.ok(!(await page.content()).includes("PRIVATE_PAYOUT_ACCOUNT"));
    await width();
    await button("اردو").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await width();
    await button("English").click();
    await page
      .getByRole("link", { name: /Check available slots/ })
      .first()
      .click();
    const tomorrow = shift(dateOf(Date.now()), 1);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("date=" + tomorrow)),
      page.locator("input[type=date]").fill(tomorrow),
    ]);
    await page.locator("button.slot:enabled").first().click();
    await page.locator("input[name=name]").fill("Mobile guest");
    await page.locator("input[name=phone]").fill("03001234567");
    await width();
    await button("Reserve and pay").click();
    await page.waitForURL("**/track/*");
    await expect(
      page.getByText("Test", { exact: false }).first(),
    ).toBeVisible();
    const file = page.locator("input[type=file]");
    await file.setInputFiles({
      name: "bad.png",
      mimeType: "image/png",
      buffer: Buffer.from("test"),
    });
    await button("Submit proof").click();
    await expect(page.getByRole("alert")).toBeVisible();
    await file.setInputFiles("public/aqsa-192.png");
    await button("Submit proof").click();
    await expect(page.getByText("Payment under review")).toBeVisible();
    await width();
    await page.goto("/admin");
    await page.locator("input[name=login]").fill("mobiletest");
    await page.locator("input[name=password]").fill(pass);
    await button("Sign in").click();
    await expect(button("Today")).toBeVisible();
    await expect(page.getByText(/Mobile guest/)).toBeVisible();
    await width();
    page.on("dialog", (d) => d.accept());
    await button("Verify receipt & confirm").click();
    await expect(page.getByText("Saved")).toBeVisible();
    await button("Calendar").click();
    await expect(page.getByText("Weekly group")).toBeVisible();
    await button("Reports").click();
    await expect(page.getByText("Gross received")).toBeVisible();
    await button("Settings").click();
    await expect(page.getByText("Hours & rates")).toBeVisible();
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
      String(e)
        .replace(/track\/[\w-]+/g, "track/[private]")
        .slice(0, 500),
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
