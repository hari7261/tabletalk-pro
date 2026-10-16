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
    isAvailable: item.is_available !== false,
    ingredients: item.ingredients || [],
    nutrition: (item.nutrition as { calories: number; protein: number; carbs: number; fat: number }) || {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    },
  }));
}

export type MenuItemInput = {
  id?: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  veg: boolean;
  prepTime?: number;
  rating?: number;
  reviewsCount?: number;
  popular?: boolean;
  chefSpecial?: boolean;
  isAvailable?: boolean;
  ingredients?: string[];
  nutrition?: { calories: number; protein: number; carbs: number; fat: number };
  addons?: { name: string; price: number }[];
};

export async function fetchItemRawAddons(itemId: string): Promise<{ name: string; price: number }[]> {
  try {
    const { data, error } = await (supabase.from("menu_item_addons") as any)
      .select("name, price")
      .eq("menu_item_id", itemId)
      .order("price", { ascending: true });

    if (error || !data) return [];
    return (data as any[]).map((a) => ({
      name: a.name,
      price: Number(a.price),
    }));
  } catch {
    return [];
  }
}

export async function saveItemAddons(itemId: string, addons: { name: string; price: number }[]): Promise<void> {
  try {
    await (supabase.from("menu_item_addons") as any).delete().eq("menu_item_id", itemId);
    if (addons && addons.length > 0) {
      const rows = addons
        .filter((a) => a.name.trim().length > 0)
        .map((a) => ({
          menu_item_id: itemId,
          name: a.name.trim(),
          price: Math.max(0, Number(a.price) || 0),
        }));
      if (rows.length > 0) {
        await (supabase.from("menu_item_addons") as any).insert(rows);
      }
    }
  } catch (err) {
    console.error("Error saving item addons:", err);
  }
}

export async function createMenuItem(input: MenuItemInput): Promise<{ success: boolean; data?: MenuItem; error?: string }> {
  try {
    const slug = input.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const generatedId = input.id || `item_${slug || "dish"}_${Date.now().toString(36)}`;

    const row = {
      id: generatedId,
      restaurant_id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      name: input.name.trim(),
      description: input.description.trim(),
      price: input.price,
      image_url: input.image.trim() || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80",
      category_id: input.category,
      veg: Boolean(input.veg),
      rating: input.rating !== undefined ? Number(input.rating) : 4.8,
      reviews_count: input.reviewsCount !== undefined ? Number(input.reviewsCount) : 0,
      prep_time: input.prepTime || 15,
      popular: Boolean(input.popular),
      chef_special: Boolean(input.chefSpecial),
      is_available: input.isAvailable !== false,
      ingredients: input.ingredients || [],
      nutrition: input.nutrition || { calories: 0, protein: 0, carbs: 0, fat: 0 },
    };

    const { data, error } = await (supabase.from("menu_items") as any)
      .insert(row)
      .select()
      .single();

    if (error) throw error;

    if (input.addons && input.addons.length > 0) {
      await saveItemAddons(data.id, input.addons);
    }

    return {
      success: true,
      data: {
        id: data.id,
        name: data.name,
        description: data.description,
        price: Number(data.price),
        image: data.image_url,
        category: data.category_id,
        veg: Boolean(data.veg),
        rating: Number(data.rating),
        reviews: data.reviews_count,
        prepTime: data.prep_time,
        popular: data.popular,
        chefSpecial: data.chef_special,
        isAvailable: data.is_available !== false,
        ingredients: data.ingredients || [],
        nutrition: data.nutrition,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create menu item";
    return { success: false, error: msg };
  }
}

export async function updateMenuItem(
  id: string,
  input: Partial<MenuItemInput>
): Promise<{ success: boolean; error?: string }> {
  try {
    const payload: Record<string, any> = {};
    if (input.name !== undefined) payload.name = input.name.trim();
    if (input.description !== undefined) payload.description = input.description.trim();
    if (input.price !== undefined) payload.price = input.price;
    if (input.image !== undefined) payload.image_url = input.image.trim();
    if (input.category !== undefined) payload.category_id = input.category;
    if (input.veg !== undefined) payload.veg = Boolean(input.veg);
    if (input.prepTime !== undefined) payload.prep_time = input.prepTime;
    if (input.rating !== undefined) payload.rating = Number(input.rating);
    if (input.reviewsCount !== undefined) payload.reviews_count = Number(input.reviewsCount);
    if (input.popular !== undefined) payload.popular = Boolean(input.popular);
    if (input.chefSpecial !== undefined) payload.chef_special = Boolean(input.chefSpecial);
    if (input.isAvailable !== undefined) payload.is_available = Boolean(input.isAvailable);
    if (input.ingredients !== undefined) payload.ingredients = input.ingredients;
    if (input.nutrition !== undefined) payload.nutrition = input.nutrition;

    const { error } = await (supabase.from("menu_items") as any)
      .update(payload)
      .eq("id", id);

    if (error) throw error;

    if (input.addons !== undefined) {
      await saveItemAddons(id, input.addons);
    }

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update menu item";
    return { success: false, error: msg };
  }
}

export async function toggleMenuItemStock(
  id: string,
  isAvailable: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await (supabase.from("menu_items") as any)
      .update({ is_available: isAvailable })
      .eq("id", id);

    if (error) throw error;
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to toggle stock status";
    return { success: false, error: msg };
  }
}

export async function deleteMenuItem(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await (supabase.from("menu_items") as any)
      .delete()
      .eq("id", id);

    if (error) throw error;
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to delete menu item";
    return { success: false, error: msg };
  }
}
