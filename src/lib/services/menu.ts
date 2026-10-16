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

export async function fetchItemAddons(itemId: string): Promise<MenuItemAddon[]> {
  try {
    const { data, error } = await (supabase.from("menu_item_addons") as any)
      .select("id, name, price")
      .eq("menu_item_id", itemId)
      .order("price", { ascending: true });

    if (error || !data || data.length === 0) {
      // Fallback: sensible defaults so the menu stays shoppable pre-migration
      return [
        { id: "extra-cheese", label: "Extra Cheese", price: 40 },
        { id: "extra-sauce", label: "Extra Sauce", price: 0 },
        { id: "less-spicy", label: "Less Spicy", price: 0 },
        { id: "more-spicy", label: "Extra Spicy", price: 0 },
      ];
    }

    return (data as any[]).map((a) => ({
      id: a.id,
      label: a.name,
      price: Number(a.price),
    }));
  } catch {
    return [
      { id: "extra-cheese", label: "Extra Cheese", price: 40 },
      { id: "extra-sauce", label: "Extra Sauce", price: 0 },
      { id: "less-spicy", label: "Less Spicy", price: 0 },
      { id: "more-spicy", label: "Extra Spicy", price: 0 },
    ];
  }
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
