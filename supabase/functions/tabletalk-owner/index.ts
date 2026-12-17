// Only the Supabase runtime holds the privileged key. Never log request bodies.
export async function handle(
  req: Request,
  url: string,
  anon: string,
  secret: string,
) {
  const respond = (message: string, status: number) =>
    Response.json({ error: message }, { status });
  if (req.method !== "POST") return respond("POST required", 405);
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ") || !secret || !anon)
    return respond("Access denied", 403);
  const rpc = async (name: string, body: object) =>
    fetch(url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        apikey: anon,
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const admin = async (path: string, method: string, body?: object) =>
    fetch(url + "/auth/v1/admin/users" + path, {
      method,
      headers: {
        apikey: secret,
        Authorization: "Bearer " + secret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  try {
    // Verify the bearer with Auth and resolve current permissions independently.
    const [auth, session] = await Promise.all([
      fetch(url + "/auth/v1/user", {
        headers: { apikey: anon, Authorization: authorization },
      }),
      rpc("tt_console", { op: "session" }),
    ]);
    if (!auth.ok || !session.ok) return respond("Sign in again", 401);
    const actor = await session.json();
    if (
      !actor.uid ||
      actor.uid !== (await auth.json()).id ||
      actor.owner !== true
    )
      return respond("Platform owner required", 403);
    const { op, payload: p } = await req.json();
    if (
      typeof p?.password !== "string" ||
      p.password.trim().length < 12 ||
      new TextEncoder().encode(p.password).length > 72
    )
      return respond("Use at least 12 characters and at most 72 bytes.", 400);
    if (op === "change-owner-password") {
      const result = await rpc("tt_owner_target", {
        location_id: p.id,
        expected_uid: p.expectedOwner,
        expected_count: p.count,
      });
      if (!result.ok)
        return respond(
          "Refresh the assignment or use the verified email reset option.",
          403,
        );
      const uid = await result.json();
      if (!uid || uid !== p.expectedOwner)
        return respond("Owner changed. Refresh the page.", 409);
      const changed = await admin("/" + encodeURIComponent(uid), "PUT", {
        password: p.password,
      });
      if (!changed.ok)
        return respond(
          "Password update failed. Choose a different password and retry.",
          400,
        );
      return Response.json({ changed: true });
    }
    if (op !== "provision-owner") return respond("Unsupported request", 400);
    const { name, slug, address, parent, plan, tables, days, trial } = p;
    const email = String(p.email || "")
      .trim()
      .toLowerCase();
    if (
      !email ||
      !name ||
      !plan ||
      !slug ||
      !Number.isInteger(+tables) ||
      +tables < 1 ||
      !Number.isInteger(+days) ||
      +days < 1
    )
      return respond("Check the location details.", 400);
    const created = await admin("", "POST", {
      email,
      password: p.password,
      email_confirm: true,
      app_metadata: { tabletalk_managed: true },
    });
    if (!created.ok)
      return respond(
        "Could not create the login. Check the credentials or select an existing verified owner.",
        409,
      );
    const user = await created.json();
    if (
      !user.id ||
      user.email?.toLowerCase() !== email ||
      user.app_metadata?.tabletalk_managed !== true
    )
      return respond("Check the new account before retrying.", 409);
    // Allowlist fields so credentials cannot enter the console audit payload.
    const saved = await rpc("tt_console", {
      op: "create",
      payload: {
        name,
        slug,
        address,
        parent,
        plan,
        tables,
        days,
        trial,
        email,
      },
    });
    if (!saved.ok) {
      // Never delete a login after an ambiguous timeout or gateway failure.
      if ([400, 409, 422].includes(saved.status)) {
        const removed = await admin(
          "/" + encodeURIComponent(user.id),
          "DELETE",
        );
        if (removed.ok)
          return respond(
            "Location rejected. Check the slug, plan limits and access days. The new login was removed.",
            400,
          );
      }
      return respond(
        "Login created. Check the location list before retrying with Existing owner.",
        409,
      );
    }
    return Response.json({ created: true });
  } catch {
    return respond(
      "Could not confirm the result. Refresh before retrying.",
      502,
    );
  }
}
declare const Deno: {
  serve: (fn: (request: Request) => Promise<Response>) => unknown;
  env: { get: (name: string) => string | undefined };
};

if (typeof Deno !== "undefined")
  Deno.serve((req) =>
    handle(
      req,
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    ),
  );
