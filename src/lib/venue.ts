import { supabase } from "@/lib/supabase";

export const db = supabase as any;
export function selectVenue(id: string, table = "") {
  sessionStorage.setItem("tt-venue", id);
  sessionStorage.setItem("active_table_number", table);
}
let pending: Promise<string> | undefined;
export async function venue(): Promise<string> {
  // Staff workspaces must never inherit a customer QR session or the oldest restaurant.
  if (/^\/(admin|kds)(\/|$)/.test(location.pathname)) {
    const {data:{session}}=await db.auth.getSession();
    const id=session && sessionStorage.getItem("tt-staff:"+session.user.id);
    if(!id) throw Error("Choose an authorized branch.");
    return id;
  }
  const current = sessionStorage.getItem("tt-venue");
  if (current) return current;
  pending ??= (async () => {
    const { data, error } = await db
      .from("restaurants")
      .select("id")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (error || !data) throw Error("No active restaurant. Scan the table code.");
    const selected = sessionStorage.getItem("tt-venue") || data.id;
    sessionStorage.setItem("tt-venue", selected);
    return selected;
  })().finally(() => {
    pending = undefined;
  });
  return pending;
}

