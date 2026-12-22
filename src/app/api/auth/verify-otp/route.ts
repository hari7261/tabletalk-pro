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

    // Ensure a confirmed user exists for this verified email without sending any Supabase email
    await db.auth.admin
      .createUser({
        email,
        email_confirm: true,
        user_metadata: { name: finalName },
      })
      .catch(() => {});

    const { data: linkData, error: linkErr } = await db.auth.admin.generateLink({
      type: "magiclink",
      email,
    });

    if (linkErr || !linkData?.user || !linkData?.properties?.hashed_token) {
      return NextResponse.json(
        { error: "Could not start verified session. Check SUPABASE_SERVICE_ROLE_KEY." },
        { status: 500 },
      );
    }

    await db.auth.admin
      .updateUserById(linkData.user.id, {
        email_confirm: true,
        user_metadata: {
          ...(linkData.user.user_metadata || {}),
          name: finalName,
        },
      })
      .catch(() => {});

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

    const res = NextResponse.json({
      verified: true,
      email,
      tokenHash: linkData.properties.hashed_token,
    });
    res.cookies.delete(OTP_COOKIE);
    return res;
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : "OTP verification failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
