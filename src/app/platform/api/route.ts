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
  const { op, payload, view } = (await req.json().catch(() => null)) ?? {};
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
    if (
      [
        "provision-owner",
        "change-owner-password",
        "change-my-password",
      ].includes(op)
    ) {
      if (
        typeof payload.password !== "string" ||
        payload.password.trim().length < 12 ||
        new TextEncoder().encode(payload.password).length > 72
      )
        return NextResponse.json(
          {
            error:
              "Choose a password of at least 12 characters and at most 72 bytes.",
          },
          { status: 400 },
        );
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const headers = {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      };
      try {
        if (op === "change-my-password") {
          const me = await call(
            "/rest/v1/rpc/tt_console",
            { op: "session" },
            token,
          );
          const user = await fetch(url + "/auth/v1/user", {
            headers,
            cache: "no-store",
          });
          if (!user.ok) throw Error();
          const { email, id } = await user.json();
          if (
            !email ||
            id !== me.uid ||
            typeof payload.current !== "string" ||
            !payload.current
          )
            throw Error();
          const verified = await call("/auth/v1/token?grant_type=password", {
            email,
            password: payload.current,
          });
          if (verified.user?.id !== id || !verified.access_token) throw Error();
          const fresh = {
            ...headers,
            Authorization: "Bearer " + verified.access_token,
          };
          const updated = await fetch(url + "/auth/v1/user", {
            method: "PUT",
            headers: fresh,
            body: JSON.stringify({
              password: payload.password,
              current_password: payload.current,
            }),
          });
          await fetch(
            url + "/auth/v1/logout?scope=" + (updated.ok ? "global" : "local"),
            { headers: fresh, method: "POST" },
          ).catch(() => null);
          if (!updated.ok) throw Error();
          const out = NextResponse.json({ changed: true });
          out.cookies.set(key, "", { ...cookie, maxAge: 0 });
          return out;
        }
        const response = await fetch(url + "/functions/v1/tabletalk-owner", {
          method: "POST",
          headers,
          body: JSON.stringify({ op, payload }),
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok || !(result.created || result.changed))
          return NextResponse.json(
            { error: result.error || "Unable to manage this owner login." },
            { status: response.ok ? 400 : response.status },
          );
        return NextResponse.json(result);
      } catch {
        return NextResponse.json(
          {
            error:
              op === "change-my-password"
                ? "Check your current password and choose a different new password."
                : "Unable to confirm changes. Refresh before trying again.",
          },
          { status: 400 },
        );
      }
    }
    if (Object.keys(payload).some((k) => /password|confirm|current/i.test(k)))
      return NextResponse.json({ error: "Invalid field" }, { status: 400 });
    if (op === "recover-owner") {
      // Never accept an email address or redirect destination from the browser.
      const current = await call(
        "/rest/v1/rpc/tt_workspace",
        { section: "restaurants", location_id: payload.id },
        token,
      );
      if (current.owner !== true)
        return NextResponse.json(
          { error: "Platform owner required" },
          { status: 403 },
        );
      const venue = current.venues?.find(
        (v: { restaurant_id: string }) => v.restaurant_id === payload.id,
      );
      if (
        !venue?.owner ||
        !venue.owner_id ||
        venue.owner_id !== payload.expectedOwner
      )
        return NextResponse.json(
          { error: "Owner assignment changed. Refresh this page." },
          { status: 409 },
        );
      const origin =
        process.env.TABLETALK_SITE_URL || "https://bookmyfood.vercel.app";
      const url = new URL("/reset-password", origin);
      if (url.protocol !== "https:")
        throw Error("Missing secure site configuration");
      const response = await fetch(
        process.env.NEXT_PUBLIC_SUPABASE_URL +
          "/auth/v1/recover?redirect_to=" +
          encodeURIComponent(url.href),
        {
          method: "POST",
          cache: "no-store",
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email: venue.owner }),
        },
      );
      if (!response.ok)
        return NextResponse.json(
          {
            error:
              response.status === 429
                ? "Too many requests. Try later."
                : "Recovery request failed. Check email settings.",
          },
          { status: response.status === 429 ? 429 : 502 },
        );
      return NextResponse.json({ accepted: true });
    }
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
    if (op === "session")
      return NextResponse.json(
        await call("/rest/v1/rpc/tt_console", { op }, token),
      );
    if (!view?.section)
      return NextResponse.json({ error: "Missing workspace" }, { status: 400 });
    return NextResponse.json(
      await call(
        "/rest/v1/rpc/tt_workspace",
        {
          section: view.section,
          location_id: view.id ?? null,
          page_no: view.page ?? 0,
          search_text: view.search ?? "",
          status_filter: view.status ?? "",
          command: op,
          fields: payload,
        },
        token,
      ),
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
