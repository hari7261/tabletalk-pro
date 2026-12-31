import { expired, remainingSeconds } from "../policy";
import { reconcile } from "../reconcile";
import { orderContext } from "../server";

export async function POST(req: Request) {
  try {
    const { db, o, headers, keyId } = await orderContext(req, true);
    if (o.payment_status === "paid") {
      return Response.json(
        { error: "This order is already paid.", alreadyPaid: true },
        { status: 409 },
      );
    }

    if (o.payment_status === "failed") {
      return Response.json({status:"failed",error:"Previous checkout failed. Please start a new order."},{status:409});
    }
    if (expired(o.created_at)) {
      const result = await reconcile(db,o);
      return Response.json({...result, alreadyPaid:result.paid, error:"Checkout expired. Check payment status."},{status:409});
    }
    const { data: access, error: accessError } = await db
      .from("tt_access")
      .select("online,ordering,expires_at,parent_id")
      .eq("restaurant_id", o.restaurant_id)
      .maybeSingle();
    const { data: venueRow, error: venueError } = await db
      .from("restaurants")
      .select("is_active")
      .eq("id", o.restaurant_id)
      .maybeSingle();
    let parentActive = true;
    if (access?.parent_id) {
      const { data: parentRow } = await db
        .from("restaurants")
        .select("is_active")
        .eq("id", access.parent_id)
        .maybeSingle();
      parentActive = Boolean(parentRow?.is_active);
    }
    if (
      accessError ||
      venueError ||
      !access?.online ||
      !access?.ordering ||
      !venueRow?.is_active ||
      !parentActive ||
      (access.expires_at && Date.parse(access.expires_at) <= Date.now())
    ) {
      return Response.json(
        { error: "Online UPI payment is not enabled for this restaurant." },
        { status: 409 },
      );
    }

    const lookup = () =>
      db
        .from("payments")
        .select("provider_order_id,status")
        .eq("order_id", o.id)
        .eq("provider", "razorpay")
        .maybeSingle();

    let { data, error: lookupError } = await lookup();
    if (lookupError) throw Error("Payment lookup unavailable");
    const amount = Math.round(Number(o.grand_total) * 100);

    if (data) {
      const result = await reconcile(db,o);
      // Reuse the original provider ID only after checking every attempt.
      if (!("status" in result) || (result.status !== "unattempted" && result.status !== "retryable") || data.status !== "created")
        return Response.json({...result, alreadyPaid:result.paid, error:result.paid ? "Already paid." : "Check your previous payment before trying again."},{status:409});
    }

    if (!data) {
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        signal: AbortSignal.timeout(8000),
        method: "POST",
        headers,
        body: JSON.stringify({
          amount,
          currency: "INR",
          receipt: o.id,
          payment_capture: 1,
          notes: {
            order_id: o.id,
            restaurant_id: o.restaurant_id,
            table_number: o.table_number,
            payment_method: "upi",
          },
        }),
      });
      if (!res.ok) {
        return Response.json(
          { error: "Could not create Razorpay payment order. Check your Razorpay keys." },
          { status: 502 },
        );
      }
      const intent = await res.json();
      if (!intent.id || intent.amount !== amount || intent.currency !== "INR") {
        return Response.json(
          { error: "Razorpay returned an invalid order payload." },
          { status: 502 },
        );
      }
      const { data: custProfile } = await db
        .from("customer_profiles")
        .select("name,email")
        .eq("id", o.customer_id)
        .maybeSingle();
      const { error } = await db.from("payments").insert({
        order_id: o.id,
        restaurant_id: o.restaurant_id,
        user_id: o.customer_id,
        amount,
        currency: "INR",
        provider: "razorpay",
        provider_order_id: intent.id,
        status: "created",
        metadata: {
          checkout: "v2",
          method: "upi",
          customer_name: custProfile?.name || null,
          customer_email: custProfile?.email || null,
          table_number: o.table_number || null,
        },
      });
      if (error) {
        return Response.json(
          { error: "Unable to record payment intent in the database." },
          { status: 500 },
        );
      }
      data = (await lookup()).data;
    }

    if (!data || data.status !== "created" || expired(o.created_at)) {
      return Response.json(
        { error: "Unable to load payment order from database." },
        { status: 500 },
      );
    }
    const remaining = remainingSeconds(o.created_at);
    if (!remaining) return Response.json({error:"Checkout closed. Check payment status."},{status:409});
    return Response.json({ keyId, amount, razorpayOrderId: data.provider_order_id,
      remainingSeconds: remaining, expiresAt: Date.parse(o.created_at) + 120000 });
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Unable to start payment. Check your order before retrying.";
    return Response.json({ error: message }, { status: 409 });
  }
}


