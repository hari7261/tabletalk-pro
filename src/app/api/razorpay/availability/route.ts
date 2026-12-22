export const dynamic = "force-dynamic";
export function GET() {
  const enabled = Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.RAZORPAY_KEY_SECRET &&
    process.env.RAZORPAY_WEBHOOK_SECRET &&
    (process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)
  );
  return Response.json(
    enabled ? { enabled: true } : { enabled: false, reason: "gateway_not_configured" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
