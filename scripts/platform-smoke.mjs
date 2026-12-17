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
  let extraLists = 0;
  p.on("request", (req) => {
    if (req.url() === root + "/api" && req.postDataJSON()?.op === "list")
      extraLists++;
  });
  await p.goto(root + "/restaurants");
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
  await p.getByRole("button",{name:"Owner",exact:true}).click();
  await p.getByRole("button", { name: "Send reset link" }).click();
  await p.getByRole("button", { name: "Confirm" }).click();
  await p.getByText("Password reset requested").waitFor();
  const send = async (token, expectedOwner) =>
    (
      await p.request.post(root + "/api", {
        headers: {
          origin: new URL(root).origin,
          cookie: "tt-console=" + token,
        },
        data: {
          op: "recover-owner",
          payload: { id: "1", expectedOwner, email: "wrong@example.test" },
        },
      })
    ).status();
  assert.equal(await send("employee", "verified"), 403);
  assert.equal(await send("local", "old"), 409);
  assert.equal(await send("local", "verified"), 200);
  const ownerAction = async (token, op, payload) =>
    (
      await p.request.post(root + "/api", {
        headers: {
          origin: new URL(root).origin,
          cookie: "tt-console=" + token,
        },
        data: { op, payload },
      })
    ).status();
  const change = {
    id: "1",
    expectedOwner: "verified",
    count: 2,
    password: "fixture-owner-only",
  };
  assert.equal(
    await ownerAction("employee", "change-owner-password", change),
    403,
  );
  assert.equal(
    await ownerAction("local", "change-owner-password", {
      ...change,
      expectedOwner: "wrong",
    }),
    409,
  );
  assert.equal(
    await ownerAction("local", "provision-owner", {
      ...change,
      name: "Test",
      email: "owner@example.test",
      slug: "test",
      tables: 1,
      days: 14,
      plan: "Standard",
    }),
    409,
  );
  await p.goto(root + "/restaurants/1");
  await p.getByRole("button",{name:"Owner",exact:true}).click();
  await p.fill("[name=password]", change.password);
  await p.fill("[name=confirm]", change.password);
  await p.getByRole("button", { name: "Change owner password" }).click();
  await p.getByRole("button", { name: "Confirm" }).click();
  await p.getByText("Owner password changed").waitFor();
  await p.goto(root + "/restaurants/new");
  await p.fill("[name=name]", "New location");
  await p.fill("[name=slug]", "new-location");
  await p.fill("[name=email]", "new@example.test");
  await p.fill("[name=password]", change.password);
  await p.fill("[name=confirm]", change.password);
  await p.getByRole("button", { name: "Create location" }).click();
  await p.getByRole("button", { name: "Confirm" }).click();
  await p.waitForURL(root + "/restaurants");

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
  assert.equal(await p.locator("aside nav a").count(),6)
  await p.goto(root+"/restaurants/1")
  await p.waitForSelector("fieldset")
  for(const name of ["Branches","Subscription","Features","Payments","Activity","Overview"]){
    await p.locator(".detail-tabs").getByRole("button",{name,exact:true}).click()
  }
  await p.locator("summary.profile").click()
  await p.getByText("Sign out", { exact: true }).click();
  await p.waitForURL(root + "/login");
  assert.equal(
    await ownerAction("local", "change-my-password", {
      current: "test",
      password: "fixture-owner-only",
    }),
    200,
  );
  assert.equal(extraLists, 0);
  await p.goto(new URL("/reset-password", root).href);
  await p.getByText(/link is invalid or expired/).waitFor();
  const user = { id: "owner", email: "owner@example.test" };
  let changed = false;
  await p.route("http://127.0.0.1:4567/auth/v1/**", async (route) => {
    const req = route.request();
    if (req.method() === "PUT") changed = true;
    await route.fulfill({
      json: user,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "GET,PUT,POST",
      },
    });
  });
  const enc = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const mock = [
    enc({ alg: "HS256" }),
    enc({ exp: Math.floor(Date.now() / 1000) + 3600, sub: "owner" }),
    enc("fixture"),
  ].join(".");
  await p.goto(
    new URL(
      "/reset-password?test=1#type=recovery&access_token=" +
        mock +
        "&refresh_token=fixture",
      root,
    ).href,
  );
  await p.getByText(/Changing the password for/).waitFor();
  await p.fill("[name=password]", "only-a-fixture-1");
  await p.fill("[name=confirm]", "only-a-fixture-1");
  await p.getByRole("button", { name: "Save password" }).click();
  await p.getByText(/Password updated/).waitFor();
  assert(changed);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}
