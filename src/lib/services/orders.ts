import { supabase } from "@/lib/supabase";
import type { KitchenStage, PaymentStatus } from "@/lib/menu-data";
import { createPaymentRecord } from "@/lib/services/payment";

export interface KitchenOrderItem {
  name: string;
  qty: number;
  note?: string;
}

export interface KitchenOrderData {
  id: string;
  table: string;
  placed: string;
  stage: KitchenStage;
  items: KitchenOrderItem[];
}

export interface CustomerOrderHistoryItem {
  id: string;
  rawId: string;
  tableNumber: string;
  grandTotal: number;
  kitchenStage: KitchenStage;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  createdAt: string;
  itemsSummary: string;
  hasReviewed: boolean;
}

export async function fetchKitchenOrders(): Promise<KitchenOrderData[]> {
  try {
    const { data, error } = await (supabase.from("orders") as any)
      .select(`
        id,
        table_number,
        kitchen_stage,
        created_at,
        order_items (
          item_title,
          quantity,
          selected_options
        )
      `)
      .order("created_at", { ascending: false });

    if (error || !data) return [];

    return (data as any[]).map((o) => {
      const items: KitchenOrderItem[] = (o.order_items || []).map((item: any) => {
        const opts = Array.isArray(item.selected_options) ? item.selected_options.join(", ") : undefined;
        return {
          name: item.item_title,
          qty: item.quantity,
          note: opts,
        };
      });

      const minutesAgo = Math.floor((Date.now() - new Date(o.created_at).getTime()) / 60000);
      const placed = minutesAgo <= 0 ? "Just now" : `${minutesAgo} min ago`;

      return {
        id: `#${o.id.slice(0, 6).toUpperCase()}`,
        table: o.table_number,
        placed,
        stage: o.kitchen_stage as KitchenStage,
        items,
      };
    });
  } catch {
    return [];
  }
}

const SHORT_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Resolve a short order code ("#ABCDEF" / "ABCDEF" style) to the full order UUID.
 * Fast path uses the indexed `short_code` column (see migrations/...001_orders_short_code.sql);
 * falls back to a bounded client-side scan so everything keeps working pre-migration.
 */
export async function resolveShortOrderCode(cleanCode: string): Promise<string | null> {
  const norm = cleanCode.toLowerCase().trim();
  if (SHORT_UUID_RE.test(norm)) return norm;

  try {
    const { data: byCode, error } = await (supabase.from("orders") as any)
      .select("id")
      .eq("short_code", norm)
      .limit(1);

    if (!error && byCode && byCode.length > 0) return (byCode[0] as { id: string }).id;
  } catch {
    // column may not exist yet, proceed to fallback scan
  }

  const { data: recent, error: scanErr } = await (supabase.from("orders") as any)
    .select("id")
    .order("created_at", { ascending: false })
    .limit(500);

  if (scanErr || !recent) return null;

  const match = (recent as { id: string }[]).find((o) => {
    const rowId = String(o.id).toLowerCase();
    return rowId === norm || rowId.startsWith(norm) || rowId.slice(0, 6) === norm;
  });
  return match ? match.id : null;
}

export interface DetailedOrderItem {
  id?: string;
  name: string;
  qty: number;
  unitPrice: number;
  optionsPrice: number;
  lineTotal: number;
  options?: string[];
}

export interface DetailedOrderReceipt {
  id: string;
  rawId: string;
  tableNumber: string;
  kitchenStage: KitchenStage;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  createdAt: string;
  rawCreatedAt: string;
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  items: DetailedOrderItem[];
  itemsSummary: string;
  hasReviewed: boolean;
}

export async function fetchOrderReceipt(orderIdentifier: string): Promise<DetailedOrderReceipt | null> {
  try {
    if (!orderIdentifier) return null;

    let decoded = "";
    try {
      decoded = decodeURIComponent(orderIdentifier);
    } catch {
      decoded = orderIdentifier;
    }

    const cleanId = decoded.replace(/^[#%23]+/, "").trim().toLowerCase();
    if (!cleanId) return null;

    const resolvedId = await resolveShortOrderCode(cleanId);
    if (!resolvedId) return null;

    const { data: o, error } = await (supabase.from("orders") as any)
      .select(`
        id,
        table_number,
        subtotal,
        discount,
        tax,
        grand_total,
        kitchen_stage,
        payment_status,
        payment_method,
        created_at,
        order_items (
          id,
          item_title,
          quantity,
          unit_price,
          options_price,
          line_total,
          selected_options
        ),
        reviews (
          id
        )
      `)
      .eq("id", resolvedId)
      .maybeSingle();

    if (error || !o) return null;

    const items: DetailedOrderItem[] = (o.order_items || []).map((i: any) => ({
      id: i.id,
      name: i.item_title,
      qty: i.quantity,
      unitPrice: Number(i.unit_price || 0),
      optionsPrice: Number(i.options_price || 0),
      lineTotal: Number(
        i.line_total ||
          (Number(i.unit_price || 0) + Number(i.options_price || 0)) * i.quantity
      ),
      options: i.selected_options || [],
    }));

    const itemsSummary = items.map((i) => `${i.name} ×${i.qty}`).join(", ");
    const hasReviewed = Array.isArray(o.reviews) ? o.reviews.length > 0 : Boolean(o.reviews);

    const createdDate = new Date(o.created_at);
    const formattedDate = createdDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const grandTotal = Number(o.grand_total || 0);
    const subtotal = o.subtotal ? Number(o.subtotal) : grandTotal;
    const discount = o.discount ? Number(o.discount) : 0;
    const tax = o.tax ? Number(o.tax) : 0;

    return {
      id: `#${o.id.slice(0, 6).toUpperCase()}`,
      rawId: o.id,
      tableNumber: o.table_number,
      kitchenStage: o.kitchen_stage as KitchenStage,
      paymentStatus: o.payment_status as PaymentStatus,
      paymentMethod: o.payment_method,
      createdAt: formattedDate,
      rawCreatedAt: o.created_at,
      subtotal,
      discount,
      tax,
      grandTotal,
      items,
      itemsSummary: itemsSummary || "Dine-in items",
      hasReviewed,
    };
  } catch (err) {
    console.error("Error fetching order receipt:", err);
    return null;
  }
}

export type StageUpdateResult = { success: boolean; error?: string };

export async function updateOrderStage(orderId: string, stage: KitchenStage): Promise<StageUpdateResult> {
  const cleanId = orderId.replace("#", "").toLowerCase();

  try {
    const resolvedId = await resolveShortOrderCode(cleanId);
    if (!resolvedId) {
      return { success: false, error: "Order not found in database." };
    }

    const { data: currentOrder, error: findErr } = await (supabase.from("orders") as any)
      .select("id, kitchen_stage")
      .eq("id", resolvedId)
      .maybeSingle();

    if (findErr || !currentOrder) {
      return { success: false, error: findErr?.message || "Order not found in database." };
    }

    // Validate state machine transitions client-side (DB trigger re-enforces it)
    const currentStage = currentOrder.kitchen_stage as KitchenStage;
    const allowedTransitions: Record<KitchenStage, KitchenStage[]> = {
      received: ["preparing", "cancelled"],
      preparing: ["ready", "cancelled"],
      ready: ["served", "cancelled"],
      served: [],
      cancelled: [],
    };

    if (currentStage !== stage && !allowedTransitions[currentStage]?.includes(stage)) {
      return { success: false, error: `Invalid transition from "${currentStage}" to "${stage}".` };
    }

    const { error } = await (supabase.from("orders") as any)
      .update({ kitchen_stage: stage })
      .eq("id", currentOrder.id);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update order stage";
    return { success: false, error: msg };
  }
}

export async function createSupabaseOrder(params: {
  table: string;
  customerId?: string;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paymentMethod: string;
  couponCode?: string | null;
  clientOrderToken?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  items: { itemId: string; name: string; qty: number; unitPrice: number; optionsPrice: number; options: string[] }[];
}): Promise<{ orderId: string; formattedId: string }> {
  // Idempotency check using client_order_token
  const clientToken = params.clientOrderToken || `token_${Math.random().toString(36).slice(2, 12)}`;

  const { data: existingOrder } = await (supabase.from("orders") as any)
    .select("id")
    .eq("client_order_token", clientToken)
    .maybeSingle();

  if (existingOrder) {
    return {
      orderId: existingOrder.id,
      formattedId: `#${existingOrder.id.slice(0, 6).toUpperCase()}`,
    };
  }

  // Insert order
  const { data: order, error: orderErr } = await (supabase.from("orders") as any)
    .insert({
      restaurant_id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      table_number: params.table,
      customer_id: params.customerId || null,
      subtotal: params.subtotal,
      tax: params.tax,
      discount: params.discount,
      grand_total: params.total,
      payment_method: params.paymentMethod,
      payment_status: params.paymentMethod === "counter" ? "pending" : "paid",
      kitchen_stage: "received",
      coupon_code: params.couponCode || null,
      client_order_token: clientToken,
    })
    .select()
    .single();

  if (orderErr || !order) {
    throw new Error(orderErr?.message || "Failed to create order in database");
  }

  // Insert order items snapshot
  const orderItemsPayload = params.items.map((i) => ({
    order_id: order.id,
    menu_item_id: i.itemId,
    item_title: i.name,
    unit_price: i.unitPrice,
    quantity: i.qty,
    options_price: i.optionsPrice,
    selected_options: i.options,
    line_total: (i.unitPrice + i.optionsPrice) * i.qty,
  }));

  await (supabase.from("order_items") as any).insert(orderItemsPayload);

  // Insert dedicated payment record if online payment
  if (params.paymentMethod !== "counter" && params.razorpayOrderId) {
    await createPaymentRecord({
      orderId: order.id,
      userId: params.customerId,
      providerOrderId: params.razorpayOrderId,
      providerPaymentId: params.razorpayPaymentId,
      amount: params.total,
      status: "paid",
      signatureVerified: true,
      paymentMethod: params.paymentMethod,
      providerSignature: params.razorpaySignature,
      capturedAt: new Date().toISOString(),
    });
  }

  return {
    orderId: order.id,
    formattedId: `#${order.id.slice(0, 6).toUpperCase()}`,
  };
}

export async function fetchCustomerOrders(customerId?: string): Promise<CustomerOrderHistoryItem[]> {
  try {
    let query = (supabase.from("orders") as any)
      .select(`
        id,
        table_number,
        grand_total,
        kitchen_stage,
        payment_status,
        payment_method,
        created_at,
        order_items (
          item_title,
          quantity
        ),
        reviews (
          id
        )
      `)
      .order("created_at", { ascending: false });

    if (customerId) {
      query = query.eq("customer_id", customerId);
    }

    const { data, error } = await query;
    if (error || !data) return [];

    return (data as any[]).map((o) => {
      const itemsSummary = (o.order_items || [])
        .map((i: any) => `${i.item_title} ×${i.quantity}`)
        .join(", ");

      const hasReviewed = Array.isArray(o.reviews) ? o.reviews.length > 0 : Boolean(o.reviews);

      const createdDate = new Date(o.created_at);
      const formattedDate = createdDate.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });

      return {
        id: `#${o.id.slice(0, 6).toUpperCase()}`,
        rawId: o.id,
        tableNumber: o.table_number,
        grandTotal: Number(o.grand_total),
        kitchenStage: o.kitchen_stage as KitchenStage,
        paymentStatus: o.payment_status as PaymentStatus,
        paymentMethod: o.payment_method,
        createdAt: formattedDate,
        itemsSummary: itemsSummary || "Dine-in items",
        hasReviewed,
      };
    });
  } catch {
    return [];
  }
}

export async function submitOrderReview(params: {
  orderId: string;
  customerId?: string;
  customerName: string;
  rating: number;
  foodQualityRating?: number;
  serviceRating?: number;
  text: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const cleanId = params.orderId.replace("#", "").toLowerCase();
    const resolvedId = await resolveShortOrderCode(cleanId);

    if (!resolvedId) {
      return { success: false, error: "Order not found." };
    }

    // Verify kitchen_stage is served
    const { data: order } = await (supabase.from("orders") as any)
      .select("id, restaurant_id, kitchen_stage, customer_id")
      .eq("id", resolvedId)
      .maybeSingle();

    if (!order) {
      return { success: false, error: "Order not found." };
    }

    if (order.kitchen_stage !== "served") {
      return { success: false, error: "Reviews can only be submitted for completed/served orders." };
    }

    const { error } = await (supabase.from("reviews") as any).insert({
      restaurant_id: order.restaurant_id || "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      order_id: order.id,
      customer_id: params.customerId || order.customer_id,
      customer_name: params.customerName,
      rating: params.rating,
      food_quality_rating: params.foodQualityRating || params.rating,
      service_rating: params.serviceRating || params.rating,
      text: params.text,
    });

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to submit review";
    return { success: false, error: msg };
  }
}

export async function checkOrderHasReviewed(orderId: string): Promise<boolean> {
  try {
    const cleanId = orderId.replace("#", "").toLowerCase();
    const resolvedId = await resolveShortOrderCode(cleanId);
    if (!resolvedId) return false;

    const { data } = await (supabase.from("reviews") as any)
      .select("id")
      .eq("order_id", resolvedId)
      .maybeSingle();

    return !!data;
  } catch {
    return false;
  }
}

export function subscribeToOrder(orderId: string, onStageChange: (stage: KitchenStage) => void) {
  const cleanId = orderId.replace("#", "").toLowerCase();

  const channel = supabase
    .channel(`order-stage-${cleanId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "orders",
      },
      (payload) => {
        const row = payload.new as any;
        if (!row || !row.kitchen_stage) return;
        // Match by full UUID or by short-id suffix
        const rowId = (row.id || "").toLowerCase();
        if (rowId === cleanId || rowId.includes(cleanId)) {
          onStageChange(row.kitchen_stage as KitchenStage);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToKitchenQueue(onUpdate: () => void) {
  const channel = supabase
    .channel("kitchen-orders-queue")
    .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => onUpdate())
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
