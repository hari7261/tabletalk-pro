import { backend, capture, razorpayCredentials, recordFailure } from "../server";

export async function POST(req: Request) {
  try {
    const db = backend();
    const jwt = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
    if (!jwt) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }
    const {
      data: { user },
    } = await db.auth.getUser(jwt);
    if (!user) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const orderId = typeof body?.id === "string" ? body.id : "";
    if (!orderId) {
      return Response.json({ error: "Order ID is required" }, { status: 400 });
    }

    const { data: order } = await db
      .from("orders")
      .select("id,restaurant_id,customer_id,grand_total,payment_status")
      .eq("id", orderId)
      .maybeSingle();

    if (!order) {
      return Response.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.customer_id !== user.id) {
      const { data: staffRow } = await db
        .from("restaurant_users")
        .select("role,tt_verified")
        .eq("restaurant_id", order.restaurant_id)
        .eq("user_id", user.id)
        .eq("tt_verified", true)
        .in("role", ["restaurant_admin", "manager"])
        .maybeSingle();

      if (!staffRow) {
        return Response.json({ error: "Not authorized for this order" }, { status: 403 });
      }
    }

    const { data: payRow } = await db
      .from("payments")
      .select("id,provider_order_id,provider_payment_id,status,utr,vpa")
      .eq("order_id", order.id)
      .eq("provider", "razorpay")
      .maybeSingle();

    if (order.payment_status === "paid" && payRow?.status === "paid") {
      return Response.json({
        paid: true,
        paymentId: payRow.provider_payment_id,
        utr: payRow.utr || null,
        vpa: payRow.vpa || null,
      });
    }

    if (!payRow?.provider_order_id) {
      return Response.json({ paid: false, status: "not_started" });
    }

    const { headers } = razorpayCredentials();
    const res = await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(payRow.provider_order_id)}/payments`,
      { headers, cache: "no-store" },
    );
    if (!res.ok) {
      return Response.json(
        { error: "Unable to check payment status with Razorpay right now." },
        { status: 502 },
      );
    }

    const list = await res.json();
    const items: any[] = Array.isArray(list?.items) ? list.items : [];

    // Prefer captured payment first, then authorized (auto-capture it)
    let settled = items.find((p) => p.status === "captured");
    if (!settled) {
      const authorized = items.find((p) => p.status === "authorized");
      if (authorized) {
        const capRes = await fetch(
          `https://api.razorpay.com/v1/payments/${encodeURIComponent(authorized.id)}/capture`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({
              amount: Math.round(Number(order.grand_total) * 100),
              currency: "INR",
            }),
          },
        );
        if (capRes.ok) {
          settled = await capRes.json();
        }
      }
    }

    if (settled && settled.status === "captured") {
      const details = await capture(settled, null);
      return Response.json({
        paid: true,
        paymentId: settled.id,
        utr: details.utr,
        vpa: details.vpa,
      });
    }

    // Record latest failure reason if Razorpay shows a failed attempt
    const failed = items.find((p) => p.status === "failed");
    if (failed) {
      await recordFailure(
        payRow.provider_order_id,
        failed.id,
        failed.error_code,
        failed.error_description || failed.error_reason,
      );
      return Response.json({
        paid: false,
        status: "failed",
        reason: failed.error_description || failed.error_reason || "Payment failed at bank/UPI app.",
      });
    }

    return Response.json({ paid: false, status: "pending" });
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : "Could not sync payment status.";
    return Response.json({ error: message }, { status: 500 });
  }
}
