import { supabase } from "@/lib/supabase";

export interface RestaurantInfo {
  name: string;
  tagline: string;
  address: string;
  table: string;
  rating: number;
  reviews: number;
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
  const { data, error } = await (supabase.from("restaurants") as any)
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    console.error("Error fetching restaurant info from database:", error);
    return {
      name: "Saffron & Co.",
      tagline: "Modern Indian Kitchen & Café",
      address: "12 Church Street, Bengaluru",
      table: "T-14",
      rating: 4.8,
      reviews: 2413,
    };
  }

  return {
    name: data.name,
    tagline: data.tagline || "Modern Indian Kitchen",
    address: data.address || "Main Street",
    table: "T-14",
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
