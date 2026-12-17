import { NextRequest, NextResponse } from "next/server";
import { call, key } from "../server";
function originHost(value: string) {
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}
export async function POST(req: NextRequest) {
  if (
    req.headers.get("content-type") !== "application/json" ||
    !req.headers.get("origin") ||
    originHost(req.headers.get("origin")!) !== req.headers.get("host")
  )
    return new Response(null, { status: 403 });
  const { op, payload } = (await req.json().catch(() => null)) ?? {};
  if (
    typeof op !== "string" ||
    !payload ||
    typeof payload !== "object" ||
    JSON.stringify(payload).length > 12000
  )
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const cookie = {
    path: "/platform",
    httpOnly: true,
    secure: req.nextUrl.protocol === "https:",
    sameSite: "strict" as const,
  };
  const token = req.cookies.get(key)?.value;
  if (op === "logout") {
    if (token)
      await call("/auth/v1/logout?scope=local", {}, token).catch(() => null);
    const out = NextResponse.json({});
    out.cookies.set(key, "", { ...cookie, maxAge: 0 });
    return out;
  }
  try {
    if (op === "login") {
      const auth = await call("/auth/v1/token?grant_type=password", {
        email: payload.email,
        password: payload.password,
      });
      if (!auth.access_token) throw Error();
      await call(
        "/rest/v1/rpc/tt_console",
        { op: "session" },
        auth.access_token,
      );
      const out = NextResponse.json({});
      out.cookies.set(key, auth.access_token, {
        ...cookie,
        maxAge: Math.min(3600, auth.expires_in),
      });
      return out;
    }
    if (!token)
      return NextResponse.json({ error: "Please sign in" }, { status: 401 });
    if (op === "health") {
      const started = Date.now();
      const me = await call(
        "/rest/v1/rpc/tt_console",
        { op: "session" },
        token,
      );
      if (!me.owner) return new Response(null, { status: 403 });
      const database = Date.now() - started;
      const checks = await Promise.all(
        ["/auth/v1/user", "/storage/v1/bucket"].map(async (path) => {
          const start = Date.now();
          try {
            const response = await fetch(
              process.env.NEXT_PUBLIC_SUPABASE_URL + path,
              {
                cache: "no-store",
                headers: {
                  apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
                  Authorization: "Bearer " + token,
                },
                signal: AbortSignal.timeout(5000),
              },
            );
            return response.ok
              ? Date.now() - start + " ms"
              : "HTTP " + response.status;
          } catch {
            return "Unreachable";
          }
        }),
      );
      return NextResponse.json({
        Database: database + " ms",
        Authentication: checks[0],
        Storage: checks[1],
        Deployment:
          process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) ||
          "Revision unavailable",
      });
    }
    return NextResponse.json(
      await call("/rest/v1/rpc/tt_console", { op, payload }, token),
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Request failed";
    const denied =
      op === "login" || /JWT|Platform access required/i.test(message);
    return NextResponse.json(
      {
        error: denied
          ? "Sign in with an authorized platform account."
          : message,
      },
      { status: denied ? 401 : 400 },
    );
  }
}
