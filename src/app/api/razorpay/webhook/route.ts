import { matches, capture, backend, recordFailure } from "../server";
export async function POST(req: Request) {
  const raw = await req.text();
  if (!matches(raw, req.headers.get("x-razorpay-signature") || "", process.env.RAZORPAY_WEBHOOK_SECRET))
    return new Response(null, { status: 401 });
  try {
    const body = JSON.parse(raw);
    if (["payment.captured", "order.paid"].includes(body.event)) {
      const p = body.payload.payment.entity;
      await capture(p, "capture:" + p.id);
    } else {
      if (body.event === "payment.failed") {
        const p = body.payload?.payment?.entity;
        await recordFailure(
          p?.order_id,
          p?.id,
          p?.error_code,
          p?.error_description || p?.error_reason,
        );
      }
      const id = req.headers.get("x-razorpay-event-id");
      if (!id) return new Response(null, { status: 400 });
      const { error } = await backend()
        .from("payment_webhook_events")
        .insert({
          event_id: "rzp:" + id,
          provider: "razorpay",
          event_type: body.event,
          provider_payment_id: body.payload?.payment?.entity?.id || null,
          payload: { event: body.event, refund_id: body.payload?.refund?.entity?.id },
          signature_verified: true,
          processed: body.event === "payment.failed",
        });
      if (error && error.code !== "23505") throw Error("Unable to queue payment event");
    }
    return Response.json({ received: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
