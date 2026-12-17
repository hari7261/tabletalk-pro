import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

if (!supabaseUrl || !supabaseAnonKey) {
  if (typeof window !== "undefined") {
    console.error(
      "Missing Supabase environment variables! Check your .env file.",
    );
  }
}

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Keep email recovery isolated from a signed-in customer or staff session.
const recovery =
  typeof window !== "undefined" &&
  window.location.pathname === "/reset-password";
export const supabase = createClient<Database>(
  supabaseUrl,
  supabaseAnonKey,
  recovery
    ? {
        auth: {
          persistSession: false,
          detectSessionInUrl: false,
          autoRefreshToken: false,
        },
      }
    : undefined,
);
