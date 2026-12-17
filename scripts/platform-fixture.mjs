import http from "node:http";
const venue = {
  restaurant_id: "1",
  name: "The Urban Kitchen",
  owner: "owner@example.test",
  owner_id: "verified",
  active: true,
  slug: "the-urban-kitchen",
  plan: "Standard",
  usage: 245,
  tables: 5,
};
const data = {
  uid: "test",
  role: "Owner",
  rights: [
    "locations",
    "plans",
    "renew",
    "features",
    "billing",
    "support",
    "announce",
    "audit",
    "analytics",
  ],
  owner: true,
  venues: [
    venue,
    {
      ...venue,
      name: "Westside Cafe",
      restaurant_id: "2",
      parent_id: "1",
      slug: "westside",
      usage: 96,
      trial: true,
    },
  ],
  plans: [{ name: "Standard", monthly_inr: 500 }],
  archived: [],
  records: [],
  roles: [],
  users: [],
  months: [],
  history: [],
};
http
  .createServer(async (req, res) => {
    let raw = "";
    for await (const buf of req) raw += buf;
    const body = JSON.parse(raw || "{}");
    if (req.url === "/functions/v1/tabletalk-owner") {
      const { handle } =
        await import("../supabase/functions/tabletalk-owner/index.ts");
      const url = "http://127.0.0.1:4567";
      const out = await handle(
        new Request(url, {
          method: "POST",
          body: raw,
          headers: { Authorization: req.headers.authorization },
        }),
        url,
        "local",
        "backend",
      );
      res.statusCode = out.status;
      return res.end(await out.text());
    }
    if (req.url === "/auth/v1/user")
      return res.end(
        JSON.stringify({ id: "test", email: "test@example.test" }),
      );
    if (req.url.startsWith("/auth/v1/token"))
      return res.end(
        JSON.stringify({
          access_token: "local",
          expires_in: 3600,
          user: { id: "test" },
        }),
      );
    if (req.url === "/rest/v1/rpc/tt_owner_target")
      return res.end(JSON.stringify("verified"));
    if (req.url.startsWith("/auth/v1/admin/users")) {
      if (
        req.headers.authorization !== "Bearer backend" ||
        body.password !== "fixture-owner-only"
      )
        res.statusCode = 403;
      if (req.method === "POST" && body.email === "owner@example.test")
        res.statusCode = 409;
      return res.end(
        JSON.stringify({
          id: "new",
          email: body.email,
          app_metadata: body.app_metadata,
        }),
      );
    }
    if (
      body.op === "create" &&
      /password|fixture-owner-only|confirm/.test(raw)
    ) {
      res.statusCode = 400;
      return res.end("{}");
    }
    if (req.url.startsWith("/auth/v1/recover")) {
      if (
        body.email !== "owner@example.test" ||
        !decodeURIComponent(req.url).endsWith("/reset-password")
      )
        res.statusCode = 400;
      return res.end("{}");
    }
    if (req.headers.authorization === "Bearer employee")
      return res.end(JSON.stringify({ ...data, owner: false }));
    if (body.op) console.log(body.op);

    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify(
        req.url.startsWith("/auth/")
          ? { access_token: "local", expires_in: 3600 }
          : data,
      ),
    );
  })
  .listen(4567, "127.0.0.1");
