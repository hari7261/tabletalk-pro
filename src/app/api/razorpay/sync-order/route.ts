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

    const result = await reconcile(db, order);
    return Response.json({...result, remainingSeconds: remainingSeconds(order.created_at)},
      { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({error:"Payment verification unavailable. Check again before paying."},{status:503});
  }
}
