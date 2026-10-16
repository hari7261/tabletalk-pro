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
    const rawSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!rawSecret) {
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
    }

    const secret = rawSecret.trim().replace(/^["']|["']$/g, "");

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

    // 1. Log the incoming webhook event
    const eventId = payload.id || `evt_${Math.random().toString(36).substring(2, 12)}`;
    try {
      const { error: insertErr } = await admin.from("payment_webhook_events").insert({
        provider: "razorpay",
        event_id: eventId,
        event_type: event,
        provider_payment_id: providerPaymentId || null,
        payload: payload,
        signature_verified: true,
        processed: false,
      });
      if (insertErr) {
        // If event_id unique violation, skip processing but return OK to prevent Razorpay from retrying
        if (insertErr.code === "23505") {
          return NextResponse.json({ status: "ok", received: true, detail: "duplicate event" });
        }
        throw insertErr;
      }
    } catch (e) {
      console.error("Webhook logging error:", e);
      return NextResponse.json({ status: "ok", received: true, detail: "logging failed" });
    }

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
      // Mark as processed since we intentionally ignored this type
      await admin.from("payment_webhook_events").update({ processed: true }).eq("event_id", eventId);
      return NextResponse.json({ status: "ok", received: true, detail: "event ignored" });
    }

    // Update the dedicated payments record idempotently.
    // Also include captured_at if event is captured
    const updatePayload: any = {
      status,
      provider_payment_id: providerPaymentId,
      signature_verified: true,
      updated_at: new Date().toISOString(),
    };

    if (event === "payment.captured") {
      updatePayload.captured_at = new Date().toISOString();
      updatePayload.payment_method = paymentEntity?.method || null;
    } else if (event === "payment.failed") {
      updatePayload.failure_code = paymentEntity?.error_code || null;
      updatePayload.failure_reason = paymentEntity?.error_description || null;
    }

    const { error: payErr } = await admin
      .from("payments")
      .update(updatePayload)
      .eq("provider_order_id", providerOrderId);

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

    // 2. Log webhook handling as fully processed
    await admin.from("payment_webhook_events").update({ processed: true }).eq("event_id", eventId);

    return NextResponse.json({ status: "ok", received: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Webhook processing error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}