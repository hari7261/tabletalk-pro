import { orderContext } from "../server";
export async function POST(req: Request) {
  try {
    const { db, o, headers, keyId } = await orderContext(req);
    const { data: access } = await db
      .from("tt_access")
      .select("online,expires_at,restaurants(is_active)")
      .eq("restaurant_id", o.restaurant_id)
      .single();
    if (
      !access?.online ||
      !(access.restaurants as any)?.is_active ||
      (access.expires_at && Date.parse(access.expires_at) <= Date.now())
    )
      throw Error();
    const lookup = () => db.from("payments").select("provider_order_id").eq("order_id", o.id).single();
    let { data } = await lookup();
    const amount = Math.round(Number(o.grand_total) * 100);
    if (!data) {
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers,
        body: JSON.stringify({ amount, currency: "INR", receipt: o.id }),
      });
      if (!res.ok) throw Error();
      const intent = await res.json();
      if (!intent.id || intent.amount !== amount || intent.currency !== "INR") throw Error();
      const { error } = await db
        .from("payments")
        .insert({
          order_id: o.id,
          restaurant_id: o.restaurant_id,
          user_id: o.customer_id,
          amount,
          currency: "INR",
          provider: "razorpay",
          provider_order_id: intent.id,
          status: "created",
          metadata: { checkout: "v2" },
        });
      if (error && error.code !== "23505") throw Error();
      data = (await lookup()).data;
    }
    if (!data) throw Error();
    return Response.json({ keyId, amount, razorpayOrderId: data.provider_order_id });
  } catch {
    return Response.json(
      { error: "Unable to start payment. Check your order before retrying." },
      { status: 409 },
    );
  }
}
