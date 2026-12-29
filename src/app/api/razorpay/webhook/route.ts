import { matches, capture, backend } from "../server";
import { reconcile, orderFields } from "../reconcile";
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
        if (!p?.order_id || !p?.id) return new Response(null, { status: 400 });
        const db = backend();
        const payment = await db.from("payments").select("order_id")
          .eq("provider","razorpay").eq("provider_order_id",p.order_id).maybeSingle();
        if (payment.error) throw Error("Payment lookup unavailable");
        if (payment.data) {
          const row = await db.from("orders").select(orderFields).eq("id",payment.data.order_id).single();
          if (row.error || !row.data) throw Error("Order lookup unavailable");
          // A failed attempt can coexist with a later successful attempt on the same order.
          if (row.data.payment_status === "pending") {
            const state = await reconcile(db, row.data, true);
            if ("status" in state && state.status === "unattempted") throw Error("Awaiting provider update");
          }
        }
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
