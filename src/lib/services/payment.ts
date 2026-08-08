import { fetchCoupons } from "@/lib/services/restaurant";
import { supabase } from "@/lib/supabase";

export interface OrderCalculationResult {
  valid: boolean;
  subtotal: number;
  tax: number;
  taxRate: number;
  currency: string;
  discount: number;
  grandTotal: number;
  itemSnapshots: {
    menu_item_id: string;
    item_title: string;
    unit_price: number;
    quantity: number;
    options_price: number;
    selected_options: string[];
    line_total: number;
  }[];
  error?: string;
}

export async function fetchRestaurantSettings(restaurantId: string = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"): Promise<{
  isOpen: boolean;
  taxRate: number;
  currency: string;
  minOrderAmount: number;
  serviceChargePercent: number;
}> {
  try {
    const { data, error } = await (supabase.from("restaurant_settings") as any)
      .select("*")
      .eq("restaurant_id", restaurantId)
      .maybeSingle();

    if (error || !data) {
      return {
        isOpen: true,
        taxRate: 5.0,
        currency: "INR",
        minOrderAmount: 0,
        serviceChargePercent: 0,
      };
    }

    return {
      isOpen: data.is_open ?? true,
      taxRate: Number(data.tax_rate ?? 5.0),
      currency: data.currency || "INR",
      minOrderAmount: Number(data.min_order_amount ?? 0),
      serviceChargePercent: Number(data.service_charge_percent ?? 0),
    };
  } catch {
    return {
      isOpen: true,
      taxRate: 5.0,
      currency: "INR",
      minOrderAmount: 0,
      serviceChargePercent: 0,
    };
  }
}

export async function validateAndCalculateOrder(
  lines: { itemId: string; qty: number; options: string[]; optionsPrice: number }[],
  couponCode?: string | null,
  restaurantId: string = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"
): Promise<OrderCalculationResult> {
  try {
    if (!lines || lines.length === 0) {
      return { valid: false, subtotal: 0, tax: 0, taxRate: 5.0, currency: "INR", discount: 0, grandTotal: 0, itemSnapshots: [], error: "Cart is empty." };
    }

    // 1. Fetch dynamic tax rate & config from restaurant_settings
    const settings = await fetchRestaurantSettings(restaurantId);
    if (!settings.isOpen) {
      return { valid: false, subtotal: 0, tax: 0, taxRate: settings.taxRate, currency: settings.currency, discount: 0, grandTotal: 0, itemSnapshots: [], error: "Restaurant is currently closed for ordering." };
    }

    // 2. Fetch active prices directly from DB
    const itemIds = lines.map((l) => l.itemId);
    const { data: dbItems, error: itemsErr } = await (supabase.from("menu_items") as any)
      .select("*")
      .in("id", itemIds);

    if (itemsErr || !dbItems) {
      return { valid: false, subtotal: 0, tax: 0, taxRate: settings.taxRate, currency: settings.currency, discount: 0, grandTotal: 0, itemSnapshots: [], error: "Failed to load database pricing." };
    }

    let subtotal = 0;
    const itemSnapshots = [];

    for (const line of lines) {
      const dbItem = (dbItems as any[]).find((i) => i.id === line.itemId);
      if (!dbItem || !dbItem.is_available) {
        return {
          valid: false,
          subtotal: 0,
          tax: 0,
          taxRate: settings.taxRate,
          currency: settings.currency,
          discount: 0,
          grandTotal: 0,
          itemSnapshots: [],
          error: `Item "${dbItem?.name || line.itemId}" is currently unavailable.`,
        };
      }

      const unitPrice = Number(dbItem.price);
      const lineTotal = (unitPrice + (line.optionsPrice || 0)) * line.qty;
      subtotal += lineTotal;

      itemSnapshots.push({
        menu_item_id: dbItem.id,
        item_title: dbItem.name,
        unit_price: unitPrice,
        quantity: line.qty,
        options_price: line.optionsPrice || 0,
        selected_options: line.options || [],
        line_total: lineTotal,
      });
    }

    if (subtotal < settings.minOrderAmount) {
      return {
        valid: false,
        subtotal,
        tax: 0,
        taxRate: settings.taxRate,
        currency: settings.currency,
        discount: 0,
        grandTotal: 0,
        itemSnapshots: [],
        error: `Minimum order amount is ${settings.currency} ${settings.minOrderAmount}.`,
      };
    }

    let discountPercent = 0;
    if (couponCode) {
      const activeCoupons = await fetchCoupons();
      const matched = activeCoupons.find((c) => c.code.toUpperCase() === couponCode.toUpperCase());
      if (matched) {
        discountPercent = matched.discount_percent;
      }
    }

    const discount = Math.round(subtotal * discountPercent);
    const taxableSubtotal = Math.max(0, subtotal - discount);

    // Dynamic tax calculation using DB taxRate (e.g. 5.0%)
    const tax = Math.round(taxableSubtotal * (settings.taxRate / 100));
    const grandTotal = taxableSubtotal + tax;

    return {
      valid: true,
      subtotal,
      tax,
      taxRate: settings.taxRate,
      currency: settings.currency,
      discount,
      grandTotal,
      itemSnapshots,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Validation failed";
    return { valid: false, subtotal: 0, tax: 0, taxRate: 5.0, currency: "INR", discount: 0, grandTotal: 0, itemSnapshots: [], error: msg };
  }
}

export async function createRazorpayOrder(amountInInr: number): Promise<{ razorpayOrderId: string; keyId: string }> {
  try {
    const res = await fetch("/api/razorpay/create-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: amountInInr }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to create Razorpay order");
    }

    const data = await res.json();
    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";

    return {
      razorpayOrderId: data.razorpayOrderId,
      keyId,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Razorpay order creation error";
    throw new Error(msg);
  }
}

export async function createPaymentRecord(params: {
  orderId: string;
  restaurantId?: string;
  userId?: string;
  providerOrderId: string;
  providerPaymentId?: string;
  amount: number; // in INR
  currency?: string;
  status?: "created" | "pending" | "paid" | "failed";
  signatureVerified?: boolean;
  paymentMethod?: string;
  providerSignature?: string;
  capturedAt?: string;
  failureCode?: string;
  failureReason?: string;
}): Promise<string> {
  // Convert INR amount to paise (BIGINT)
  const amountInPaise = Math.round(params.amount * 100);

  const { data, error } = await (supabase.from("payments") as any)
    .insert({
      order_id: params.orderId,
      restaurant_id: params.restaurantId || "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      user_id: params.userId || null,
      provider: "razorpay",
      provider_order_id: params.providerOrderId,
      provider_payment_id: params.providerPaymentId || null,
      amount: amountInPaise,
      currency: params.currency || "INR",
      status: params.status || "created",
      signature_verified: params.signatureVerified || false,
      payment_method: params.paymentMethod || null,
      provider_signature: params.providerSignature || null,
      captured_at: params.capturedAt || null,
      failure_code: params.failureCode || null,
      failure_reason: params.failureReason || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create payment record");
  }

  return data.id;
}

export async function verifyRazorpaySignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<boolean> {
  try {
    const res = await fetch("/api/razorpay/verify-payment", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      return false;
    }

    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}
