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

export function razorpayCredentials() {
  const keyId = (process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !secret) throw Error("Missing provider configuration");
  const headers = {
    Authorization: "Basic " + Buffer.from(keyId + ":" + secret).toString("base64"),
    "Content-Type": "application/json",
  };
  return { keyId, secret, headers };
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
    (o.payment_status !== "pending" && !(allowSettled && ["paid","failed"].includes(o.payment_status)))
  )
    throw Error("Invalid checkout");
  const { keyId, secret, headers } = razorpayCredentials();
  return { db, o, body, keyId, secret, headers };
}

export function extractPaymentDetails(p: any) {
  const utr: string | null =
    p?.acquirer_data?.rrn ||
    p?.acquirer_data?.upi_transaction_id ||
    p?.upi?.transaction_id ||
    null;
  const vpa: string | null = p?.vpa || p?.upi?.vpa || null;
  const method: string = p?.method || "upi";
  return {
    utr,
    vpa,
    method,
    metadata: {
      checkout: "v2",
      method,
      vpa,
      utr,
      upi_flow: p?.upi?.flow || null,
      bank: p?.bank || null,
      wallet: p?.wallet || null,
      email: p?.email || null,
      contact: p?.contact || null,
      fee: typeof p?.fee === "number" ? p.fee : null,
      tax: typeof p?.tax === "number" ? p.tax : null,
      acquirer_data: p?.acquirer_data || null,
    },
  };
}

export async function capture(p: any, event: string | null, signature?: string | null) {
  if (
    !p ||
    p.status !== "captured" ||
    p.currency !== "INR" ||
    !p.order_id ||
    !p.id ||
    !Number.isSafeInteger(p.amount)
  )
    throw Error("Capture not confirmed");

  const db = backend();
  const { error } = await db.rpc("tt_capture", {
    provider_order: p.order_id,
    payment: p.id,
    paise: p.amount,
    event_key: event,
  });
  if (error) throw Error("Settlement pending");

  const details = extractPaymentDetails(p);
  try {
    const { data: existingPay } = await db
      .from("payments")
      .select("metadata")
      .eq("provider", "razorpay")
      .eq("provider_order_id", p.order_id)
      .maybeSingle();
    const prevMeta =
      existingPay?.metadata && typeof existingPay.metadata === "object"
        ? existingPay.metadata
        : {};
    const patch: Record<string, any> = {
      payment_method: details.method,
      utr: details.utr,
      vpa: details.vpa,
      metadata: { ...prevMeta, ...details.metadata },
    };
    if (signature) patch.provider_signature = signature;
    await db
      .from("payments")
      .update(patch)
      .eq("provider", "razorpay")
      .eq("provider_order_id", p.order_id);
  } catch {
    /* Status is already captured atomically by tt_capture */
  }
  return details;
}

export async function recordFailure(
  providerOrderId: string | undefined,
  paymentId: string | undefined,
  code: string | undefined,
  reason: string | undefined,
) {
  if (!providerOrderId) return;
  try {
    const db = backend();
    await db
      .from("payments")
      .update({
        status: "failed",
        ...(paymentId ? { provider_payment_id: paymentId } : {}),
        failure_code: code || null,
        failure_reason: reason || "Payment failed",
      })
      .eq("provider", "razorpay")
      .eq("provider_order_id", providerOrderId)
      .in("status", ["created", "failed"]);
  } catch {
    /* Best-effort failure logging */
  }
}

