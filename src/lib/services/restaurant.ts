import { supabase } from "@/lib/supabase";

export interface RestaurantInfo {
  id?: string;
  slug?: string;
  name: string;
  tagline: string;
  address: string;
  table: string;
  rating: number;
  reviews: number;
}

export function getActiveTableNumber(): string {
  if (typeof window !== "undefined") {
    const fromStorage = localStorage.getItem("active_table_number");
    if (fromStorage && fromStorage.trim()) return fromStorage.trim();
  }
  return "";
}

export function setActiveTableNumber(tableNum: string): void {
  if (typeof window !== "undefined" && tableNum && tableNum.trim()) {
    localStorage.setItem("active_table_number", tableNum.trim());
  }
}

export interface CouponData {
  code: string;
  discount_percent: number;
  label: string;
}

export interface ReviewData {
  id: string;
  customer_name: string;
  rating: number;
  text: string;
  when: string;
}

export async function fetchRestaurantInfo(): Promise<RestaurantInfo> {
  let activeTable = getActiveTableNumber();

  // If no table selected in localStorage, fetch the first active table from database
  if (!activeTable) {
    try {
      const { data: firstTable } = await (supabase.from("tables") as any)
        .select("table_number")
        .eq("is_active", true)
        .order("table_number", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (firstTable?.table_number) {
        activeTable = firstTable.table_number;
        setActiveTableNumber(activeTable);
      }
    } catch (err) {
      console.warn("Could not fetch default table:", err);
    }
  }

  const { data, error } = await (supabase.from("restaurants") as any)
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    console.warn("Restaurant info not found in database, fallback to generic branding");
    return {
      name: "TableTalk Dining",
      tagline: "Smart Dine-In QR Ordering",
      address: "Main Restaurant",
      table: activeTable || "1",
      rating: 4.8,
      reviews: 0,
    };
  }

  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    tagline: data.tagline || "",
    address: data.address || "",
    table: activeTable || "1",
    rating: Number(data.rating || 4.8),
    reviews: data.reviews_count || 0,
  };
}

export async function resolveTableContext(restaurantSlug: string, tableToken: string): Promise<{ valid: boolean; restaurant?: RestaurantInfo; tableNumber?: string; error?: string }> {
  const { data: rest, error: restErr } = await (supabase.from("restaurants") as any)
    .select("*")
    .eq("slug", restaurantSlug)
    .eq("is_active", true)
    .maybeSingle();

  if (restErr || !rest) {
    return { valid: false, error: "Restaurant not found in database." };
  }

  const { data: tbl, error: tblErr } = await (supabase.from("tables") as any)
    .select("*")
    .eq("restaurant_id", rest.id)
    .eq("token", tableToken)
    .eq("is_active", true)
    .maybeSingle();

  if (tblErr || !tbl) {
    return { valid: false, error: "Table QR code not found in database." };
  }

  return {
    valid: true,
    restaurant: {
      name: rest.name,
      tagline: rest.tagline || "Modern Indian Kitchen",
      address: rest.address || "Main Street",
      table: tbl.table_number,
      rating: Number(rest.rating || 4.8),
      reviews: rest.reviews_count || 0,
    },
    tableNumber: tbl.table_number,
  };
}

export async function fetchCoupons(): Promise<CouponData[]> {
  const { data, error } = await (supabase.from("coupons") as any)
    .select("*")
    .eq("active", true);

  if (error || !data) {
    console.error("Error fetching coupons from database:", error);
    return [];
  }

  return (data as any[]).map((c) => ({
    code: c.code,
    discount_percent: Number(c.discount_percent),
    label: c.label,
  }));
}

export async function fetchReviews(): Promise<ReviewData[]> {
  const { data, error } = await (supabase.from("reviews") as any)
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !data) {
    console.error("Error fetching reviews from database:", error);
    return [];
  }

  return (data as any[]).map((r) => {
    const mins = Math.floor((Date.now() - new Date(r.created_at).getTime()) / 60000);
    const days = Math.floor(mins / 1440);
    const when = days > 0 ? `${days} days ago` : `${Math.max(1, mins)} mins ago`;

    return {
      id: r.id,
      customer_name: r.customer_name,
      rating: r.rating,
      text: r.text,
      when,
    };
  });
}

export interface AdminFeedbackItem {
  id: string;
  customerName: string;
  rating: number;
  foodQualityRating: number;
  serviceRating: number;
  text: string;
  createdAt: string;
  when: string;
  orderId?: string;
  formattedOrderId?: string;
  tableNumber?: string;
  grandTotal?: number;
  orderItems?: { name: string; qty: number }[];
}

export async function fetchAdminFeedbacks(): Promise<AdminFeedbackItem[]> {
  try {
    const { data, error } = await (supabase.from("reviews") as any)
      .select(`
        id,
        order_id,
        customer_name,
        rating,
        food_quality_rating,
        service_rating,
        text,
        created_at,
        orders (
          id,
          table_number,
          grand_total,
          order_items (
            item_title,
            quantity
          )
        )
      `)
      .order("created_at", { ascending: false });

    if (error || !data) return [];

    return (data as any[]).map((r) => {
      const order = r.orders;
      const mins = Math.floor((Date.now() - new Date(r.created_at).getTime()) / 60000);
      const hours = Math.floor(mins / 60);
      const days = Math.floor(hours / 24);
      const when =
        days > 0
          ? `${days}d ago`
          : hours > 0
          ? `${hours}h ago`
          : `${Math.max(1, mins)}m ago`;

      const formattedOrderId = order?.id ? `#${order.id.slice(0, 6).toUpperCase()}` : undefined;

      const orderItems = (order?.order_items || []).map((oi: any) => ({
        name: oi.item_title,
        qty: oi.quantity,
      }));

      return {
        id: r.id,
        customerName: r.customer_name || "Guest Diner",
        rating: Number(r.rating || 5),
        foodQualityRating: Number(r.food_quality_rating || r.rating || 5),
        serviceRating: Number(r.service_rating || r.rating || 5),
        text: r.text || "",
        createdAt: r.created_at,
        when,
        orderId: r.order_id,
        formattedOrderId,
        tableNumber: order?.table_number,
        grandTotal: order?.grand_total ? Number(order.grand_total) : undefined,
        orderItems,
      };
    });
  } catch (err) {
    console.error("Error fetching admin feedbacks:", err);
    return [];
  }
}

export function subscribeToReviews(onNewReview: () => void) {
  const channel = supabase
    .channel("admin-reviews-stream")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "reviews",
      },
      () => {
        onNewReview();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
