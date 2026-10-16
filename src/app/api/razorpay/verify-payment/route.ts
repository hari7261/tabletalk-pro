import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { error: "Missing required signature verification fields" },
        { status: 400 }
      );
    }

    const rawSecret = process.env.RAZORPAY_KEY_SECRET;
    if (!rawSecret) {
      return NextResponse.json(
        { error: "Razorpay credentials are not configured on the server" },
        { status: 500 }
      );
    }

    const secret = rawSecret.trim().replace(/^["']|["']$/g, "");

    // Signature structure: order_id | payment_id
    const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
    const expectedSignature = createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

    if (expectedSignature === razorpaySignature) {
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json(
        { success: false, error: "Payment verification failed: signature mismatch" },
        { status: 400 }
      );
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Razorpay payment verification error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
