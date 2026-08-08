import { supabase } from "@/lib/supabase";
import type { Category, MenuItem, MenuItemAddon } from "@/lib/menu-data";

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await (supabase.from("categories") as any)
    .select("*")
    .order("display_order", { ascending: true });

  if (error || !data) {
    console.error("Error fetching categories from database:", error);
    return [];
  }

  return (data as any[]).map((c) => ({
    id: c.id,
    label: c.label,
    emoji: c.emoji,
  }));
}

export async function fetchMenuItems(): Promise<MenuItem[]> {
  const { data, error } = await (supabase.from("menu_items") as any)
    .select("*");

  if (error || !data) {
    console.error("Error fetching menu items from database:", error);
    return [];
  }

  return (data as any[]).map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description,
    price: Number(item.price),
    image: item.image_url,
    category: item.category_id || "all",
    veg: Boolean(item.veg),
    rating: Number(item.rating),
    reviews: item.reviews_count,
    prepTime: item.prep_time,
    popular: item.popular,
    chefSpecial: item.chef_special,
    ingredients: item.ingredients || [],
    nutrition: (item.nutrition as { calories: number; protein: number; carbs: number; fat: number }) || {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    },
  }));
}
