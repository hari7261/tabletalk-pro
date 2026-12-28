import { venue, db } from "@/lib/venue";
import { supabase } from "@/lib/supabase";
import type { KitchenStage, PaymentStatus } from "@/lib/menu-data";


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
  photoUrl?: string;
  historyDay?: string;
  historyTime?: string;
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
      .eq("restaurant_id",await venue()).or("payment_method.eq.counter,payment_status.eq.paid").not("kitchen_stage","in","(served,cancelled)").order("created_at", { ascending: true });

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
        id: o.id,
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

export async function resolveShortOrderCode(cleanCode:string):Promise<string|null>{
  const norm=cleanCode.trim().toLowerCase();
  if(SHORT_UUID_RE.test(norm))return norm;
  if(!/^[a-f0-9]{6,8}$/.test(norm))return null;
  const {data}=await db.from("orders").select("id").eq("restaurant_id",await venue()).like("short_code",norm+"%").limit(2);
  return data?.length===1?data[0].id:null;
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

export interface DetailedOrderPayment {
  status: string;
  method: string;
  utr: string | null;
  vpa: string | null;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  capturedAt: string | null;
  rawCapturedAt: string | null;
  failureReason: string | null;
}

export interface DetailedOrderReceipt {
  restaurantId:string;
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
  paymentDetails: DetailedOrderPayment | null;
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

    const cleanId = decoded.replace(/^#/, "").trim().toLowerCase();
    if (!cleanId) return null;

    const resolvedId = await resolveShortOrderCode(cleanId);
    if (!resolvedId) return null;

    const { data: o, error } = await (supabase.from("orders") as any)
      .select(`
        id,
        table_number,
        restaurant_id,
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
        ),
        payments (
          status,
          payment_method,
          utr,
          vpa,
          provider_order_id,
          provider_payment_id,
          captured_at,
          failure_reason,
          metadata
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

    const pRow = Array.isArray(o.payments) ? o.payments[0] : o.payments;
    const meta = pRow?.metadata || {};
    const rawCap = pRow?.captured_at || null;
    const paymentDetails: DetailedOrderPayment | null = pRow
      ? {
          status: pRow.status || o.payment_status,
          method: pRow.payment_method || meta.method || o.payment_method || "upi",
          utr: pRow.utr || meta.utr || meta.acquirer_data?.rrn || null,
          vpa: pRow.vpa || meta.vpa || null,
          providerOrderId: pRow.provider_order_id || null,
          providerPaymentId: pRow.provider_payment_id || null,
          rawCapturedAt: rawCap,
          capturedAt: rawCap
            ? new Date(rawCap).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : null,
          failureReason: pRow.failure_reason || null,
        }
      : null;

    return {
      id: `#${o.id.slice(0, 6).toUpperCase()}`,
      rawId: o.id,
      restaurantId:o.restaurant_id,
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
      paymentDetails,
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
      .eq("id",currentOrder.id).eq("kitchen_stage",currentStage).select("id").single();

    if (error) {
      return { success: false, error: error.message };
    }

    if (stage === "served") {
      try {
        const {
          data: { session },
        } = await db.auth.getSession();
        if (session?.access_token) {
          fetch("/api/orders/send-receipt", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + session.access_token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ orderId: currentOrder.id }),
          }).catch(() => {});
        }
      } catch {
        /* Receipt email is best-effort and never blocks kitchen state transition */
      }
    }

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update order status";
    return { success: false, error: msg };
  }
}

export async function fetchCustomerOrders(customerId?: string, reportErrors = false): Promise<CustomerOrderHistoryItem[]> {
  try {
    if(!customerId) return [];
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
          menu_items(image_url),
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
    if (error) throw error;
    if (!data) return [];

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
        id: `#${o.id.slice(0, 8).toUpperCase()}`,
        rawId: o.id,
        tableNumber: o.table_number,
        grandTotal: Number(o.grand_total),
        kitchenStage: o.kitchen_stage as KitchenStage,
        paymentStatus: o.payment_status as PaymentStatus,
        paymentMethod: o.payment_method,
        createdAt: formattedDate,
        photoUrl: o.order_items?.[0]?.menu_items?.image_url || undefined,
        historyDay: createdDate.toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"}),
        historyTime: createdDate.toLocaleTimeString("en-IN", {hour:"numeric",minute:"2-digit"}),
        itemsSummary: itemsSummary || "Dine-in items",
        hasReviewed,
      };
    });
  } catch (error) {
    if (reportErrors) throw error;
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
      restaurant_id: order.restaurant_id,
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
        if (rowId === cleanId || rowId.startsWith(cleanId)) {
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


