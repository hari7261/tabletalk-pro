import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

// Prefer the service role key when available; fall back to anon (dev/demo setups).
const admin = createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY || anonKey, {
  auth: { persistSession: false },
});

function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  try {
    const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
    const received = Buffer.from(signature);
    const expectedBuf = Buffer.from(expected);
    return received.length === expectedBuf.length && timingSafeEqual(received, expectedBuf);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
    }

    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");
    if (!signature || !verifySignature(rawBody, signature, secret)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event as string;
    const paymentEntity = payload.payload?.payment?.entity;
    const providerOrderId = paymentEntity?.order_id as string | undefined;
    const providerPaymentId = paymentEntity?.id as string | undefined;

    if (!providerOrderId) {
      return NextResponse.json({ status: "ok", received: true, detail: "non-payment event" });
    }

    const statusMap: Record<string, string> = {
      "payment.captured": "paid",
      "payment.failed": "failed",
      "payment.disputed": "failed",
      "payment.pending": "pending",
      "payment.refunded": "refunded",
    } as const;

    const status = statusMap[event];
    if (!status) {
      return NextResponse.json({ status: "ok", received: true, detail: "event ignored" });
    }

    // Update the dedicated payments record idempotently (safe no-op if missing).
    // This is NOT the source of truth for ordering — it mirrors events for receipts/analytics.
    const { error: payErr } = await admin
      .from("payments")
      .update({
        status,
        provider_payment_id: providerPaymentId,
        signature_verified: true,
        updated_at: new Date().toISOString(),
      })
      .eq("provider_order_id", providerOrderId)
      .is("provider_payment_id", null);

    if (payErr) {
      return NextResponse.json({ error: payErr.message }, { status: 500 });
    }

    // Mark the order paid only after a verified, captured payment.
    if (status === "paid") {
      const { data: paymentRow } = await admin
        .from("payments")
        .select("order_id")
        .eq("provider_order_id", providerOrderId)
        .maybeSingle();

      if (paymentRow?.order_id) {
        await admin.from("orders").update({ payment_status: "paid" }).eq("id", paymentRow.order_id);
      }
    }

    return NextResponse.json({ status: "ok", received: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Webhook processing error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}