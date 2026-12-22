export const dynamic = "force-dynamic";
export function GET() {
  const missing: string[] = [];
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!(process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)) missing.push("RAZORPAY_KEY_ID");
  if (!process.env.RAZORPAY_KEY_SECRET) missing.push("RAZORPAY_KEY_SECRET");

  const enabled = missing.length === 0;
  return Response.json(
    enabled
      ? { enabled: true, webhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET) }
      : { enabled: false, reason: "gateway_not_configured", missing },
    { headers: { "Cache-Control": "no-store" } }
  );
}
