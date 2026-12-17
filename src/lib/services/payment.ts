import { venue, db } from "@/lib/venue";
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

export async function fetchRestaurantSettings(restaurantId?: string): Promise<{
  isOpen: boolean;
  taxRate: number;
  currency: string;
  minOrderAmount: number;
  serviceChargePercent: number;
}> {
  try {
    const { data, error } = await (supabase.from("restaurant_settings") as any)
      .select("*")
      .eq("restaurant_id",restaurantId || await venue())
      .maybeSingle();

    if (error || !data) {
      return {
        isOpen: false,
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
      isOpen: false,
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
  restaurantId?: string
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
      .eq("restaurant_id",restaurantId || await venue()).in("id", itemIds);

    if (itemsErr || !dbItems) {
      return { valid: false, subtotal: 0, tax: 0, taxRate: settings.taxRate, currency: settings.currency, discount: 0, grandTotal: 0, itemSnapshots: [], error: "Failed to load database pricing." };
    }

    let subtotal = 0;
    const itemSnapshots = [];

    for (const line of lines) {
      const dbItem = (dbItems as any[]).find((i) => i.id === line.itemId);
      if(!Number.isInteger(line.qty)||line.qty<1||line.qty>99|| !dbItem || !dbItem.is_available) {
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
    const grandTotal = Math.round((taxableSubtotal + tax)*100)/100;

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

