import { supabase } from "@/lib/supabase";
import type { TableStatus } from "@/lib/menu-data";

export interface RestaurantTableData {
  id: string;
  tableNumber: string;
  token: string;
  seats: number;
  status: TableStatus;
  guest?: string;
  todayBookings: number;
}

export async function fetchTodayTableBookings(): Promise<Record<string, number>> {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isoToday = today.toISOString();

    const { data, error } = await (supabase.from("orders") as any)
      .select("table_number")
      .gte("created_at", isoToday);

    if (error || !data) return {};

    const counts: Record<string, number> = {};
    for (const row of data) {
      const num = (row.table_number || "").trim().toUpperCase();
      if (num) {
        counts[num] = (counts[num] || 0) + 1;
      }
    }
    return counts;
  } catch (err) {
    console.error("Error fetching today's table bookings:", err);
    return {};
  }
}

export async function fetchRestaurantTables(): Promise<RestaurantTableData[]> {
  const [tablesRes, bookingsMap] = await Promise.all([
    (supabase.from("tables") as any).select("*").order("table_number", { ascending: true }),
    fetchTodayTableBookings(),
  ]);

  const { data, error } = tablesRes;

  if (error || !data) {
    console.error("Error fetching tables from database:", error);
    return [];
  }

  return (data as any[]).map((t) => {
    const num = (t.table_number || "").trim().toUpperCase();
    return {
      id: t.id,
      tableNumber: t.table_number,
      token: t.token,
      seats: t.seats,
      status: t.status as TableStatus,
      guest: t.guest_name || undefined,
      todayBookings: bookingsMap[num] || 0,
    };
  });
}

export async function validateTableNumberOrToken(input: string): Promise<{ valid: boolean; tableNumber?: string; token?: string; error?: string }> {
  const cleanInput = input.trim().toUpperCase();
  const rawDigits = cleanInput.replace(/\D/g, "");
  const formattedNum = cleanInput.startsWith("T-")
    ? cleanInput
    : rawDigits
    ? `T-${rawDigits.padStart(2, "0")}`
    : `T-${cleanInput}`;

  let query = (supabase.from("tables") as any).select("*").eq("is_active", true);

  if (rawDigits) {
    query = query.or(`table_number.eq.${cleanInput},table_number.eq.${formattedNum},token.eq.${cleanInput},table_number.eq.T-${rawDigits}`);
  } else {
    query = query.or(`table_number.eq.${cleanInput},token.eq.${cleanInput}`);
  }

  const { data, error } = await query;

  if (error || !data || (data as any[]).length === 0) {
    return { valid: false, error: `Table "${input}" not found in database.` };
  }

  // Exact match first, or first item in results
  const match = (data as any[]).find(
    (t) => t.table_number === cleanInput || t.table_number === formattedNum || t.token === cleanInput
  ) || data[0];

  return {
    valid: true,
    tableNumber: match.table_number,
    token: match.token,
  };
}

export type TableStatusUpdateResult = { success: boolean; error?: string };

export async function updateTableStatus(
  tableId: string,
  status: TableStatus,
  guestName?: string
): Promise<TableStatusUpdateResult> {
  try {
    const { error } = await (supabase.from("tables") as any)
      .update({ status, guest_name: guestName || null })
      .eq("id", tableId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update table status";
    return { success: false, error: msg };
  }
}

export function subscribeToTableUpdates(onRefresh: () => void) {
  const channel = supabase
    .channel("table-realtime-updates")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "tables",
      },
      () => {
        onRefresh();
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "orders",
      },
      () => {
        onRefresh();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
