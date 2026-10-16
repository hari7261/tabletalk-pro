import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { amount, currency = "INR" } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid order amount" }, { status: 400 });
    }

    const rawKeyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const rawKeySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!rawKeyId || !rawKeySecret) {
      return NextResponse.json({ error: "Razorpay credentials are not configured" }, { status: 500 });
    }

    const keyId = rawKeyId.trim().replace(/^["']|["']$/g, "");
    const keySecret = rawKeySecret.trim().replace(/^["']|["']$/g, "");

    // Basic Authentication with key_id:key_secret
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

    // Razorpay expects amount in the smallest currency unit (paise for INR)
    // e.g. 100 INR = 10000 paise
    const amountInSubunits = Math.round(amount * 100);

    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": authHeader,
      },
      body: JSON.stringify({
        amount: amountInSubunits,
        currency,
        receipt: `receipt_${Math.random().toString(36).substring(2, 12)}`,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: `Razorpay order creation failed: ${errText}` },
        { status: response.status }
      );
    }

    const orderData = await response.json();

    return NextResponse.json({
      success: true,
      razorpayOrderId: orderData.id,
      amount,
      currency,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Razorpay order creation error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
