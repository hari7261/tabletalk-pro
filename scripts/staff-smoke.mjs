// Run only against a local fixture build with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4567
import chrome from "@sparticuz/chromium";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: ["--no-sandbox"],
});
try {
  for (const count of [1, 2, 0]) {
    const p = await b.newPage({
      viewport: { width: count === 1 ? 360 : 1200, height: 800 },
    });
    p.setDefaultTimeout(6000);
    const venues = [
      { id: "a", name: "Blue Oak" },
      { id: "b", name: "Red Elm" },
    ].slice(0, count);
    const errors = [],
      requests = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("https://**", (r) => r.abort());
    await p.addInitScript(() => {
      localStorage.setItem(
        "sb-127-auth-token",
        JSON.stringify({
          user: { id: "staff" },
          access_token: "test",
          refresh_token: "test",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
        }),
      );
      sessionStorage.setItem("tt-venue", "guest");
    });
    await p.route("http://127.0.0.1:4567/**", async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname;
      const arg = req.postDataJSON()?.r;
      let json = [];
      if (path.endsWith("/user")) json = { id: "staff" };
      if (path.endsWith("/tt_permissions"))
        json = {
          venues,
          admin: venues.some((v) => v.id === arg),
          kitchen: false,
          feedback: false,
        };
      if (path.endsWith("/tt_inbox")) json = { items: [] };
      if (path.endsWith("/tt_metrics")) {
        requests.push(arg);
        json = Array.from({ length: 7 }, () => ({
          revenue: 0,
          orders: 0,
          day: "Mon",
        }));
      }
      if (path.endsWith("/tables"))
        json = [
          { table_number: "A", is_active: true },
          { table_number: "B", is_active: false },
        ];
      if (path.endsWith("/restaurants")) errors.push("default venue lookup");
      await route.fulfill({
        json,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
        },
      });
    });
    await p.goto("http://localhost:3133/admin");
    if (count === 0) await p.getByText("Access unavailable").waitFor();
    else {
      if (count === 2) {
        await p.getByLabel("Operating branch").selectOption("b");
      }
      await p.getByRole("heading", { name: venues.at(-1).name }).waitFor();
      await p.getByText("Active tables · 1").waitFor();
      assert.equal(
        await p.locator('a[href="/kds"],a[href="/admin/feedback"],nav').count(),
        0,
      );
      await p.getByRole("button", { name: "Staff menu" }).click();
      await p.getByText("Support & updates").waitFor();
      assert.equal(await p.locator("select").count(), count === 2 ? 1 : 0);
      await p.keyboard.press("Escape");
      assert.equal(
        await p.evaluate(() => sessionStorage.getItem("tt-venue")),
        "guest",
      );
      assert(requests.length > 0);
    }
    assert(requests.every((id) => id === venues.at(-1)?.id));
    assert.deepEqual(errors, []);
    await p.close();
    console.log("PASS", count);
  }
} finally {
  await b.close();
}
