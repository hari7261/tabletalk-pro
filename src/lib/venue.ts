import { supabase } from "@/lib/supabase";

export const db = supabase as any;
export function selectVenue(id: string, table = "") {
  sessionStorage.setItem("tt-venue", id);
  sessionStorage.setItem("active_table_number", table);
}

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
  throw Error("Select a restaurant or scan a table code.");
}
