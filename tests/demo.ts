import { chromium, expect } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
async function main() {
  const baseURL = "http://127.0.0.1:3100";
  const passwords = JSON.parse(
    await readFile(".private/demo-logins.json", "utf8"),
  );
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const errors: string[] = [];
    await mkdir(".private/screens", { recursive: true });
    for (const role of ["owner", "manager"]) {
      const page = await browser.newPage({
        baseURL,
        viewport: { width: 360, height: 800 },
      });
      page.setDefaultTimeout(45000);
      page.on("pageerror", (e) => errors.push(e.name));
      const capture = async (name: string) => {
        await page.evaluate(() => document.fonts.ready);
        const width = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (width > 0) errors.push(name + " overflow " + width);
        await page.screenshot({
          caret: "initial",
          path: ".private/screens/" + name + ".png",
        });
      };
      await page.goto("/");
      await expect(page.getByText(/Demo · Use/)).toBeVisible();
      if (role === "owner") {
        await capture("home");
        await page.setViewportSize({ width: 1280, height: 800 });
        await capture("wide");
        await page.setViewportSize({ width: 360, height: 800 });
        await Promise.all([
          page.waitForResponse((r) => r.url().includes("availability?next")),
          page.goto("/book"),
        ]);
        await page.evaluate(() => document.fonts.ready);
        await page.locator(".slot").first().waitFor();
        await capture("book");
        await page.getByRole("button", { name: "اردو" }).click();
        await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
        await capture("urdu");
        await page.getByRole("button", { name: "English" }).click();
      }
      await page.goto("/admin");
      await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.locator("[name=login]").fill(role);
      await page.locator("[name=password]").fill(passwords[role]);
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.getByText(/Sana · Demo/)).toBeVisible({
        timeout: 45000,
      });
      await capture(role);
      await page.setViewportSize({ width: 1280, height: 900 });
      await capture(role + "Dashboard");
      await page.setViewportSize({ width: 360, height: 800 });
      await page.getByRole("button", { name: "اردو" }).click();
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await capture(role + "Urdu");
      await page.getByRole("button", { name: "English" }).click();
      for (const view of ["Calendar", "Bookings", "Reports", "Settings"]) {
        const response = page.waitForResponse((r) =>
          r.url().includes("view=" + view.toLowerCase()),
        );
        await page.getByRole("button", { name: view, exact: true }).click();
        const denied =
          role === "manager" && ["Reports", "Settings"].includes(view);
        assert.equal((await response).status(), denied ? 403 : 200);
        await page.evaluate(() => document.fonts.ready);
        const titles: Record<string, string> = {
          Calendar: "Regular bookings",
          Bookings: "Show results",
          Reports: "Total received",
          Settings: "Save settings",
        };
        await expect(
          denied
            ? page.getByText("Owner access required.", { exact: true })
            : page.getByText(titles[view], { exact: true }),
        ).toBeVisible({ timeout: 20000 });
        await capture(role + view);
      }
      await page.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      "Verified demo layouts, owner controls and manager access boundaries",
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e.message.slice(0, 500));
  process.exitCode = 1;
});
