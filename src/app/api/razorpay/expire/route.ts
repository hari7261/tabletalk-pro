import { backend } from "../server";
import { checkoutWindow } from "../policy";
import { reconcile, orderFields } from "../reconcile";

export const maxDuration = 60;
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (
    !secret ||
    secret.length < 32 ||
    req.headers.get("authorization") !== "Bearer " + secret
  )
    return new Response(null, { status: 401 });
  const db = backend();
  const now = Date.now();
  const { data, error } = await db
    .from("orders")
    .select(orderFields)
    .eq("payment_status", "pending")
    .eq("tt_auto_check", true)
    .neq("payment_method", "counter")
    .not("tt_request", "is", null)
    .lte("created_at", new Date(now - checkoutWindow).toISOString())
    .order("tt_checked_at", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: false })
    .limit(40);
  if (error || !data) return new Response(null, { status: 503 });
  let checked = 0,
    errors = 0;
  const queue = [...data];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (queue.length && Date.now() - now < 38000) {
        const order = queue.shift();
        if (!order) break;
        const mark = await db
          .from("orders")
          .update({ tt_checked_at: new Date().toISOString() })
          .eq("id", order.id)
          .eq("payment_status", "pending");
        if (mark.error) {
          errors++;
          continue;
        }
        try {
          await reconcile(db, order, true);
          checked++;
        } catch {
          errors++;
        }
      }
    }),
  );
  return Response.json({ checked, errors }, { status: errors ? 503 : 200 });
}
