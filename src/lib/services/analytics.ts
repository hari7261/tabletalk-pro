import { db, venue } from "@/lib/venue";
export interface DayRevenue {
  day: string;
  orders: number;
  revenue: number;
}
export async function fetchRevenueAnalytics(): Promise<DayRevenue[]> {
  const { data, error } = await db.rpc("tt_metrics", { r: await venue() });
  if (error || !data) throw Error("Sales data unavailable");
  return data;
}
