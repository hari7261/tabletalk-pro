import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const OTP_COOKIE = "tt_otp_challenge";

export function otpSecret(): string {
  const secret = process.env.OTP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw Error("Server configuration missing: SUPABASE_SERVICE_ROLE_KEY or OTP_SECRET");
  return secret.trim();
}

export function adminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function generateOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function hashOtp(email: string, otp: string): string {
  return createHmac("sha256", otpSecret())
    .update(`${email.toLowerCase()}:${otp.trim()}`)
    .digest("hex");
}

export function signChallenge(payload: {
  email: string;
  name: string;
  exp: number;
  otpHash: string;
}): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", otpSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyChallenge(
  token: string | undefined,
): { email: string; name: string; exp: number; otpHash: string } | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".", 2);
  if (!data || !sig) return null;
  const expected = createHmac("sha256", otpSecret()).update(data).digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (
      typeof parsed?.email !== "string" ||
      typeof parsed?.name !== "string" ||
      typeof parsed?.exp !== "number" ||
      typeof parsed?.otpHash !== "string"
    ) {
      return null;
    }
    if (parsed.exp <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function safeHashEquals(aHex: string, bHex: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(aHex) || !/^[a-f0-9]{64}$/.test(bHex)) return false;
  return timingSafeEqual(Buffer.from(aHex, "hex"), Buffer.from(bHex, "hex"));
}
