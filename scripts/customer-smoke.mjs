import chrome from "@sparticuz/chromium";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(6000);
  const root = "http://localhost:" + (process.env.PORT || 3123);
  const venue = () => p.evaluate(() => sessionStorage.getItem("tt-venue"));
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.route("https://**", r => r.abort());
  await p.route("http://127.0.0.1:4567/**", async route => {
    const req = route.request();
    const url = new URL(req.url());
    let json = [];
    if (req.method() !== "OPTIONS" && url.pathname.endsWith("/restaurants")) {
      if (!url.searchParams.has("slug") && !url.searchParams.has("id"))
        errors.push("Unscoped restaurant lookup");
      if (url.searchParams.get("slug") !== "eq.bad")
        json = [{ id: "a", name: "Oak", slug: "oak", is_active: true }];
    }
    if (url.pathname.endsWith("/tt_tables")) json = [{ table_number: "T-01" }];
    await route.fulfill({json, headers: {
      "access-control-allow-origin":"*", "access-control-allow-headers":"*"
    }});
  });
  await p.goto(root + "/menu");
  await p.getByText("Choose your restaurant").waitFor();
  assert.equal(await venue(), null);
  await p.fill("[name=slug]", "oak");
  await p.click("form button");
  await p.waitForURL(root + "/");
  assert.equal(await venue(), "a");
  await p.goto(root + "/bad");
  await p.getByText("Restaurant not found").waitFor();
  assert.equal(await venue(), null);
  await p.goto(root + "/oak");
  await p.getByText("Browse Menu").waitFor();
  assert.equal(await venue(), "a");
  await p.getByRole("button", { name: "T-01" }).click();
  await p.waitForURL(root + "/menu?table=T-01");
  assert.equal(await venue(), "a");
  await p.goto(root + "/r/bad/table/key");
  await p.getByText("Invalid QR Code").waitFor();
  assert.equal(await venue(), null);
  await p.goto(root + "/r/oak/table/key");
  await p.waitForURL(root + "/menu?table=T-01");
  assert.equal(await venue(), "a");
  assert.deepEqual(errors, []);
  console.log("PASS customer entry");
} finally {
  await browser.close();
}
