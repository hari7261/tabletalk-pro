import { backend, capture, razorpayCredentials, recordFailure } from "./server";
import { classify, expired } from "./policy";

export const orderFields =
  "id,restaurant_id,customer_id,grand_total,payment_status,payment_method,created_at,tt_request";
type Order = {
  id: string;
  payment_status: string;
  payment_method: string;
  created_at: string;
  grand_total: number;
  tt_request: unknown;
};

export async function reconcile(
  db: ReturnType<typeof backend>,
  order: Order,
  background = false,
) {
  if (!order.tt_request || order.payment_method === "counter")
    throw Error("Invalid online order");
  const { data: row, error } = await db
    .from("payments")
    .select("id,provider_order_id,provider_payment_id,status,metadata")
    .eq("order_id", order.id)
    .eq("provider", "razorpay")
    .maybeSingle();
  if (error) throw Error("Payment lookup unavailable");
  if (order.payment_status === "paid")
    return {
      paid: true,
      paymentId: row?.provider_payment_id,
      utr: row?.metadata?.utr ?? row?.metadata?.acquirer_data?.rrn,
      vpa: row?.metadata?.vpa,
    };
  if (
    !["pending", "failed"].includes(order.payment_status) ||
    (row && !["created", "pending", "failed"].includes(row.status))
  ) {
    throw Error("Payment cannot be retried");
  }
  const overdue = expired(order.created_at);
  const id = row?.provider_order_id;
  async function fail(reason: string, failureId: string | null = null) {
    const { data, error } = await db.rpc("tt_fail_online", {
      target: order.id,
      intent: id ?? null,
      failed_id: failureId,
      reason: reason.slice(0, 200),
    });
    // During a rolling deployment the new RPC may not yet be visible.
    // Preserve the old provider-confirmed failure response. Never infer expiry from a DB error.
    if (error?.code === "PGRST202" && failureId && id) {
      await recordFailure(id, failureId, "PROVIDER_FAILED", reason);
      return { paid: false, status: "failed", reason };
    }
    if (error) {
      if (!background && error.code === "PGRST202" && !failureId && overdue) {
        // The gateway had no attempts, but we cannot claim that the database closed the order.
        console.error("Checkout expiry function unavailable", {code:error.code});
        return {paid:false, status:"pending", reason:"Checkout expired. The order is still being updated. Check Orders before paying again."};
      }
      throw Error("Payment reconciliation unavailable");
    }
    if (data === "paid") return { paid: true };
    if (data !== "failed") return { paid: false, status: "pending" };
    return { paid: false, status: "failed", reason };
  }
  if (!id) {
    if (row) throw Error("Incomplete payment intent");
    if (order.payment_status === "failed")
      return { paid: false, status: "failed" };
    return overdue
      ? fail("Checkout expired without a payment.")
      : { paid: false, status: "not_started" };
  }
  const { headers } = razorpayCredentials();
  const res = await fetch(
    "https://api.razorpay.com/v1/orders/" +
      encodeURIComponent(id) +
      "/payments",
    { headers, cache: "no-store", signal: AbortSignal.timeout(7000) },
  );
  if (!res.ok) throw Error("Provider unavailable");
  const list = await res.json();
  const state = classify(list, id, overdue);
  const items: {
    id: string;
    status: string;
    amount: number;
    currency: string;
    error_description?: string;
  }[] = list.items;
  if (state === "unattempted") {
    if (order.payment_status === "failed") return {paid:false, status:"failed"};
    return {paid:false, status:"unattempted"};
  }
  if (state === "pending") return { paid: false, status: "pending" };
  if (state === "expired") return fail("Checkout expired without a payment.");
  // An attempt failed, but this order can still accept payment until its original deadline.
  // Never reopen terminal orders, unknown attempts, or a payment still being processed.
  if (state === "failed" && !overdue && order.payment_status === "pending" && row?.status === "created")
    return {paid:false,status:"retryable",reason:"Payment failed. Your cart is saved."};
  if (state === "failed")
    return fail(items[0].error_description || "Payment failed.", items[0].id);
  const payment = items.find((p) => p.status === state)!;
  const amount = Math.round(Number(order.grand_total) * 100);
  if (payment.amount !== amount || payment.currency !== "INR")
    throw Error("Payment amount mismatch");
  let settled = payment;
  if (state === "authorized") {
    if (background || order.payment_status === "failed") return { paid: false, status: "pending" };
    const reply = await fetch(
      "https://api.razorpay.com/v1/payments/" +
        encodeURIComponent(payment.id) +
        "/capture",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ amount, currency: "INR" }),
        signal: AbortSignal.timeout(7000),
      },
    );
    if (!reply.ok) return { paid: false, status: "pending" };
    const body = await reply.json();
    if (body.id !== payment.id || body.order_id !== id)
      throw Error("Payment mismatch");
    settled = body;
  }
  const details = await capture(settled, null);
  return {
    paid: true,
    paymentId: settled.id,
    utr: details.utr,
    vpa: details.vpa,
  };
}

