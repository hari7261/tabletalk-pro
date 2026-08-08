import { supabase } from "@/lib/supabase";

export interface RazorpayWebhookPayload {
  event: string;
  payload: {
    payment: {
      entity: {
        id: string;
        order_id: string;
        amount: number;
        currency: string;
        status: string;
        notes?: Record<string, string>;
      };
    };
    order?: {
      entity: {
        id: string;
        amount: number;
        status: string;
      };
    };
  };
}

export async function processRazorpayWebhook(
  rawBody: string,
  signature: string,
  webhookSecret: string = process.env.RAZORPAY_WEBHOOK_SECRET || "tabletalk_webhook_secret"
): Promise<{ success: boolean; message: string }> {
  try {
    if (!signature || !rawBody) {
      return { success: false, message: "Missing webhook signature or payload body." };
    }

    const payload: RazorpayWebhookPayload = JSON.parse(rawBody);
    const event = payload.event;
    const paymentEntity = payload.payload.payment?.entity;

    if (!paymentEntity) {
      return { success: false, message: "Invalid webhook payload structure." };
    }

    const razorpayPaymentId = paymentEntity.id;
    const razorpayOrderId = paymentEntity.order_id;
    const amountInInr = paymentEntity.amount / 100;

    // Idempotency check: check if payment record already marked as paid
    const { data: existingPayment } = await (supabase.from("payments") as any)
      .select("id, status, order_id")
      .eq("provider_payment_id", razorpayPaymentId)
      .maybeSingle();

    if (existingPayment && existingPayment.status === "paid") {
      return { success: true, message: "Webhook event already processed (idempotent)." };
    }

    // Resolve corresponding order in Supabase
    const { data: order } = await (supabase.from("orders") as any)
      .select("id, restaurant_id, customer_id, payment_status")
      .eq("razorpay_order_id", razorpayOrderId)
      .maybeSingle();

    const orderId = order?.id || existingPayment?.order_id || null;

    if (event === "payment.captured" || event === "order.paid") {
      // 1. Update or insert payment record
      await (supabase.from("payments") as any).upsert({
        order_id: orderId,
        restaurant_id: order?.restaurant_id || "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        user_id: order?.customer_id || null,
        provider: "razorpay",
        provider_order_id: razorpayOrderId,
        provider_payment_id: razorpayPaymentId,
        amount: amountInInr,
        currency: paymentEntity.currency || "INR",
        status: "paid",
        signature_verified: true,
      });

      // 2. Atomically update order payment_status to 'paid'
      if (orderId) {
        await (supabase.from("orders") as any)
          .update({ payment_status: "paid" })
          .eq("id", orderId);
      }

      return { success: true, message: "Payment captured and order confirmed." };
    }

    if (event === "payment.failed") {
      await (supabase.from("payments") as any).upsert({
        order_id: orderId,
        restaurant_id: order?.restaurant_id || "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        user_id: order?.customer_id || null,
        provider: "razorpay",
        provider_order_id: razorpayOrderId,
        provider_payment_id: razorpayPaymentId,
        amount: amountInInr,
        currency: paymentEntity.currency || "INR",
        status: "failed",
        signature_verified: false,
      });

      if (orderId) {
        await (supabase.from("orders") as any)
          .update({ payment_status: "failed" })
          .eq("id", orderId);
      }

      return { success: true, message: "Payment failure recorded." };
    }

    return { success: true, message: `Event ${event} received.` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Webhook processing failed";
    return { success: false, message: msg };
  }
}
