import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { amount, currency = "INR" } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid order amount" }, { status: 400 });
    }

    const mockRazorpayOrderId = `order_${Math.random().toString(36).substring(2, 14)}`;

    return NextResponse.json({
      success: true,
      razorpayOrderId: mockRazorpayOrderId,
      amount,
      currency,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Razorpay order creation error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
