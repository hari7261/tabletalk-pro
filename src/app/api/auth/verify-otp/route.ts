import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  adminSupabase,
  hashOtp,
  OTP_COOKIE,
  safeHashEquals,
  verifyChallenge,
} from "../otp-utils";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const name = String(body?.name || "").trim();
    const otp = String(body?.otp || "").trim();

    if (!email || !otp) {
      return NextResponse.json({ error: "Enter your email and OTP code." }, { status: 400 });
    }

    const cookieStore = cookies();
    const challenge = verifyChallenge(cookieStore.get(OTP_COOKIE)?.value);
    if (!challenge || challenge.email !== email) {
      return NextResponse.json(
        { error: "OTP expired or not found. Request a new code." },
        { status: 400 },
      );
    }

    const submittedHash = hashOtp(email, otp);
    if (!safeHashEquals(submittedHash, challenge.otpHash)) {
      return NextResponse.json(
        { error: "Invalid OTP code. Please check and try again." },
        { status: 400 },
      );
    }

    const finalName = name || challenge.name;
    const db = adminSupabase();

    // Ensure a confirmed user exists before generating a session link (never mutate user after generateLink)
    const created = await db.auth.admin
      .createUser({
        email,
        email_confirm: true,
        user_metadata: { name: finalName },
      })
      .catch(() => null);

    const { data: linkData, error: linkErr } = await db.auth.admin.generateLink({
      type: "magiclink",
      email,
    });

    if (linkErr || !linkData?.user || !linkData?.properties) {
      return NextResponse.json(
        { error: linkErr?.message || "Could not start verified session. Check SUPABASE_SERVICE_ROLE_KEY." },
        { status: 500 },
      );
    }

    if (!created?.data?.user && !linkData.user.email_confirmed_at) {
      await db.auth.admin
        .updateUserById(linkData.user.id, {
          email_confirm: true,
          user_metadata: {
            ...(linkData.user.user_metadata || {}),
            name: finalName,
          },
        })
        .catch(() => {});
    }

    try {
      await (db.from("customer_profiles") as any).upsert(
        {
          id: linkData.user.id,
          name: finalName,
          email,
        },
        { onConflict: "id" },
      );
    } catch {
      /* tt_checkout also ensures customer_profiles row exists */
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const anon = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let session = null;
    if (linkData.properties.hashed_token) {
      const { data: v1 } = await anon.auth.verifyOtp({
        token_hash: linkData.properties.hashed_token,
        type: (linkData.properties.verification_type as "magiclink" | "signup") || "magiclink",
      });
      session = v1?.session ?? null;
    }
    if (!session && linkData.properties.email_otp) {
      const { data: v2 } = await anon.auth.verifyOtp({
        email,
        token: linkData.properties.email_otp,
        type: "email",
      });
      session = v2?.session ?? null;
    }

    if (!session?.access_token || !session?.refresh_token) {
      return NextResponse.json(
        { error: "Could not issue customer session. Please try again." },
        { status: 500 },
      );
    }

    const res = NextResponse.json({
      verified: true,
      email,
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
    });
    res.cookies.delete(OTP_COOKIE);
    return res;
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : "OTP verification failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
