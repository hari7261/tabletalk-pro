import { matches, capture, orderContext } from "../server";
export async function POST(req: Request) {
  try {
    const { db, o, body, headers, secret } = await orderContext(req, true);
    const { data } = await db.from("payments").select("provider_order_id").eq("order_id", o.id).single();
    const id = body.paymentId;
    if (
      !data ||
      typeof id !== "string" ||
      !/^pay_[a-zA-Z0-9]+$/.test(id) ||
      !matches(data.provider_order_id + "|" + id, body.signature, secret)
    )
      throw Error();
    const response = await fetch("https://api.razorpay.com/v1/payments/" + id, {
      headers,
      cache: "no-store",
    });
    if (!response.ok) throw Error();
    const payment = await response.json();
    if (payment.id !== id || payment.order_id !== data.provider_order_id) throw Error();
    await capture(payment, null);
    return Response.json({ success: true });
  } catch {
    return Response.json(
      { error: "Payment not yet confirmed. Check order history before paying again." },
      { status: 409 },
    );
  }
}
