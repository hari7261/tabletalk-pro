import { venue, db } from "@/lib/venue";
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
  active?: boolean;
}

export async function fetchTodayTableBookings(): Promise<Record<string, number>> {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isoToday = today.toISOString();

    const { data, error } = await (supabase.from("orders") as any)
      .select("table_number")
      .eq("restaurant_id",await venue()).gte("created_at", isoToday);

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

export async function fetchRestaurantTables(publicOnly=false): Promise<RestaurantTableData[]> {
  if(publicOnly){
    const {data}=await db.rpc("tt_tables",{r:await venue()});
    return (data||[]).map((t:any)=>({id:t.table_number,tableNumber:t.table_number,status:"available",seats:0,token:"",todayBookings:0}));
  }
  const [tablesRes, bookingsMap] = await Promise.all([
    (supabase.from("tables") as any).select("*").eq("restaurant_id",await venue()).order("table_number", { ascending: true }),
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
      active: t.is_active,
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

  const rows=await fetchRestaurantTables(true);
  const match=rows.find(t=>[cleanInput,formattedNum].includes(t.tableNumber.toUpperCase()));
  return match?{valid:true,tableNumber:match.tableNumber}:{valid:false,error:"Table not available"};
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

export function subscribeToTableUpdates(onRefresh: () => void, branch?:string) {
  const scope=branch?{filter:"restaurant_id=eq."+branch}:{};
  const channel = supabase
    .channel("table-realtime-updates")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        ...scope,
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
        ...scope,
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


