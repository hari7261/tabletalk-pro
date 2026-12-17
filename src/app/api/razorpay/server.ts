import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export function backend() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw Error("Missing payment backend configuration");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export function matches(body: string, signature: string, secret?: string) {
  if (!secret || !/^[a-f0-9]{64}$/.test(signature)) return false;
  return timingSafeEqual(
    createHmac("sha256", secret.trim()).update(body).digest(),
    Buffer.from(signature, "hex"),
  );
}
export async function orderContext(req: Request, allowSettled = false) {
  const db = backend();
  const jwt = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!jwt) throw Error("Authentication required");
  const {
    data: { user },
  } = await db.auth.getUser(jwt);
  if (!user) throw Error("Authentication required");
  const body = await req.json();
  if (typeof body.id !== "string") throw Error("Order required");
  const { data: o } = await db
    .from("orders")
    .select("*")
    .eq("id", body.id)
    .eq("customer_id", user.id)
    .single();
  if (
    !o?.tt_request ||
    o.payment_method === "counter" ||
    (o.payment_status !== "pending" && !(allowSettled && o.payment_status === "paid"))
  )
    throw Error("Invalid checkout");
  const keyId = (process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !secret) throw Error("Missing provider configuration");
  const headers = {
    Authorization: "Basic " + Buffer.from(keyId + ":" + secret).toString("base64"),
    "Content-Type": "application/json",
  };
  return { db, o, body, keyId, secret, headers };
}
export async function capture(p: any, event: string | null) {
  if (
    !p ||
    p.status !== "captured" ||
    p.currency !== "INR" ||
    !p.order_id ||
    !p.id ||
    !Number.isSafeInteger(p.amount)
  )
    throw Error("Capture not confirmed");
  const { error } = await backend().rpc("tt_capture", {
    provider_order: p.order_id,
    payment: p.id,
    paise: p.amount,
    event_key: event,
  });
  if (error) throw Error("Settlement pending");
}
