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
