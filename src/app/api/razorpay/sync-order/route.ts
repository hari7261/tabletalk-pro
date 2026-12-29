import { remainingSeconds } from "../policy";
import { backend } from "../server";
import { reconcile, orderFields } from "../reconcile";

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
      .select(orderFields)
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

    let result;
    try {
      result = await reconcile(db, order);
    } catch (err) {
      // Only known states may be reported. No raw provider payloads or customer identifiers in logs.
      const category = err instanceof Error && [
        "Provider unavailable", "Payment lookup unavailable", "Payment reconciliation unavailable",
        "Incomplete payment result", "Payment amount mismatch", "Settlement pending",
      ].includes(err.message) ? err.message : "Unknown payment check error";
      console.error("Payment sync", category);
      if (order.payment_status !== "pending" || !order.tt_request || order.payment_method === "counter")
        throw err;
      return Response.json({
        paid:false, status:"pending", verificationUnavailable:true,
        remainingSeconds:remainingSeconds(order.created_at),
        reason:"We couldn't confirm this payment. Check your bank before trying again.",
      },{headers:{"Cache-Control":"no-store"}});
    }
    return Response.json({...result, remainingSeconds: remainingSeconds(order.created_at)},
      { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({error:"Payment verification unavailable. Check again before paying."},{status:503});
  }
}
