import { matches, capture, orderContext } from "../server";
export async function POST(req: Request) {
  try {
    const { db, o, body, headers, secret } = await orderContext(req, true);
    const { data } = await db
      .from("payments")
      .select("provider_order_id,provider_payment_id,status")
      .eq("order_id", o.id)
      .single();
    const id = body.paymentId;
    if (o.payment_status === "paid" && data?.status === "paid") {
      if (data.provider_payment_id === id) {
        return Response.json({ success: true, alreadyPaid: true });
      }
      return Response.json(
        { error: "This order is already paid with another transaction." },
        { status: 409 },
      );
    }
    if (
      !data ||
      typeof id !== "string" ||
      !/^pay_[a-zA-Z0-9]+$/.test(id) ||
      !matches(data.provider_order_id + "|" + id, body.signature, secret)
    )
      throw Error("Invalid payment signature.");
    const response = await fetch("https://api.razorpay.com/v1/payments/" + id, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw Error("Could not verify payment with Razorpay.");
    let payment = await response.json();
    if (payment.id !== id || payment.order_id !== data.provider_order_id) {
      throw Error("Payment order mismatch.");
    }
    if (payment.currency !== "INR" || payment.amount !== Math.round(Number(o.grand_total) * 100))
      throw Error("Payment amount mismatch.");
    if (payment.status === "authorized") {
      if (o.payment_status === "failed") throw Error("Closed order. Check payment status.");
      const capRes = await fetch(`https://api.razorpay.com/v1/payments/${id}/capture`, {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers,
        body: JSON.stringify({ amount: Math.round(Number(o.grand_total) * 100), currency: "INR" }),
      });
      if (!capRes.ok) throw Error("Could not capture authorized payment.");
      payment = await capRes.json();
      if (payment.id !== id || payment.order_id !== data.provider_order_id)
        throw Error("Payment order mismatch.");
    }
    await capture(payment, null, body.signature);
    return Response.json({ success: true });
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Payment not yet confirmed. Check order history before paying again.";
    return Response.json({ error: message }, { status: 409 });
  }
}
