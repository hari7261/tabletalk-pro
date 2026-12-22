import nodemailer from "nodemailer";
import { NextResponse } from "next/server";
import {
  generateOtp,
  hashOtp,
  OTP_COOKIE,
  signChallenge,
} from "../otp-utils";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();

    if (!name) {
      return NextResponse.json({ error: "Enter your name." }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS;
    const from = (process.env.SMTP_FROM || user || "").trim();
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === "true"
        : port === 465;

    const missing: string[] = [];
    if (!host) missing.push("SMTP_HOST");
    if (!user) missing.push("SMTP_USER");
    if (!pass) missing.push("SMTP_PASS");
    if (missing.length > 0) {
      return NextResponse.json(
        { error: `SMTP is not configured on this server (missing: ${missing.join(", ")}).` },
        { status: 500 },
      );
    }

    const otp = generateOtp();
    const exp = Date.now() + 10 * 60 * 1000;
    const challenge = signChallenge({
      email,
      name,
      exp,
      otpHash: hashOtp(email, otp),
    });

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: email,
      subject: `${otp} is your TableTalk verification code`,
      text: `Hi ${name},\n\nYour TableTalk verification code is: ${otp}\n\nThis code expires in 10 minutes. Enter it to complete your UPI payment.\n`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #FFF8F0; border-radius: 16px; color: #212121;">
          <h2 style="margin: 0 0 8px; color: #E53935;">TableTalk Pro</h2>
          <p style="margin: 0 0 16px;">Hi ${name.replace(/[<>&"']/g, "")},</p>
          <p style="margin: 0 0 16px;">Use this one-time verification code to complete your UPI payment:</p>
          <div style="font-size: 32px; font-weight: 800; letter-spacing: 8px; text-align: center; padding: 16px; background: #FFFFFF; border-radius: 12px; border: 1px solid #EAEAEA; color: #212121;">
            ${otp}
          </div>
          <p style="margin: 16px 0 0; font-size: 13px; color: #616161;">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    const res = NextResponse.json({ sent: true });
    res.cookies.set(OTP_COOKIE, challenge, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return res;
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Could not send OTP email. Check your SMTP credentials.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
