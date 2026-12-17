import chrome from "@sparticuz/chromium";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("https://**", (r) => r.abort());
  const root = "http://localhost:" + (process.env.PORT || 3123) + "/platform";
  await p.goto(root + "/roles");
  await p.waitForURL(root + "/login");
  await p.screenshot({ path: "/tmp/signin.png" });
  await p.fill("[name=email]", "test@example.test");
  await p.fill("[name=password]", "test");
  await p.click("form button");
  await p.waitForSelector(".metrics");
  await p.waitForTimeout(600);
  await p.screenshot({ path: "/tmp/desktop.png" });
  assert.equal(
    await p
      .locator(".subscription-ring")
      .evaluate((el) => getComputedStyle(el).boxShadow),
    "none",
  );
  await p.getByRole("button", { name: "Upcoming renewals" }).click();
  await p.getByText("No matching locations.").waitFor();
  await p.getByRole("button", { name: "Locations", exact: true }).click();
  await p.locator(".directory a").first().click();
  await p.getByRole("button", { name: /Suspend / }).click();
  await p.getByRole("alertdialog").waitFor();
  await p.getByRole("button", { name: "Cancel" }).click();
  await p.setViewportSize({ width: 360, height: 800 });
  await p.getByRole("button", { name: "Toggle navigation" }).click();
  await p.getByRole("dialog").waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [360, 1024, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    for (const s of [
      "",
      "restaurants",
      "restaurants/new",
      "restaurants/1",
      "branches",
      "branches/2",
      "subscriptions",
      "subscriptions/2",
      "plans",
      "billing",
      "features",
      "analytics",
      "users",
      "roles",
      "support",
      "announcements",
      "audit-logs",
      "system-health",
      "settings",
      "profile",
    ]) {
      await p.goto(root + (s ? "/" + s : ""));
      await p.waitForSelector("fieldset");
      if (!s && width === 360) await p.screenshot({ path: "/tmp/phone.png" });
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        errors.push([width, s]);
    }
  }
  await p.getByText("Sign out").click();
  await p.waitForURL(root + "/login");
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}
