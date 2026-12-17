import { supabase } from "@/lib/supabase";

export interface CustomerProfileData {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  loyalty_points: number;
}

export async function getCurrentCustomerProfile(): Promise<CustomerProfileData | null> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await (supabase.from("customer_profiles") as any)
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (error || !data) {
      // Self-healing: if session is invalid or stale (401/403), sign out and clear localStorage
      if (error && (error.status === 401 || error.status === 403 || String(error.code) === "PGRST301")) {
        await supabase.auth.signOut();
        if (typeof window !== "undefined") {
          const tokenKey = Object.keys(localStorage).find(k => k.startsWith("sb-") && k.endsWith("-auth-token"));
          if (tokenKey) localStorage.removeItem(tokenKey);
        }
      }

      // If the query succeeded (no error) but the profile row doesn't exist,
      // dynamically create (self-heal) the profile row to avoid foreign key violations.
      if (!error && !data) {
        const fallbackProfile = {
          id: user.id,
          name: user.user_metadata?.name || user.email?.split("@")[0] || "Dine-in Guest",
          email: user.email || "",
          phone: user.user_metadata?.phone || null,

        };

        const { data: newProfile, error: insertError } = await (supabase.from("customer_profiles") as any)
          .insert(fallbackProfile)
          .select()
          .maybeSingle();

        if (!insertError && newProfile) {
          return {
            id: newProfile.id,
            name: newProfile.name,
            email: newProfile.email,
            phone: newProfile.phone || undefined,
            avatar_url: newProfile.avatar_url || undefined,
            loyalty_points: newProfile.loyalty_points ?? 0,
          };
        }
      }

      return {
        id: user.id,
        name: user.user_metadata?.name || user.email?.split("@")[0] || "Dine-in Guest",
        email: user.email || "",
        loyalty_points: 0,
      };
    }

    return {
      id: data.id,
      name: data.name,
      email: data.email,
      phone: data.phone || undefined,
      avatar_url: data.avatar_url || undefined,
      loyalty_points: data.loyalty_points ?? 0,
    };
  } catch {
    return null;
  }
}

// Password-only application flow. No passwordless fallback on failed sign-in.
export async function signUpCustomer(params: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}) {
  const email = params.email.trim().toLowerCase();
  if (!params.name.trim()) throw Error("Enter your name.");
  if (params.password.length < 8 || !params.password.trim() || params.password.trim().toLowerCase() === email) {
    throw Error("Choose at least 8 characters and a password different from your email.");
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password: params.password,
    options: { data: { name: params.name.trim(), phone: params.phone?.trim() || "" } },
  });
  if (error) throw error;
  return data.session?.user ?? null;
}

export async function signInCustomer(email: string, password: string) {
  if (!password) throw Error("Enter your password.");
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  if (!data.session?.user) throw Error("Sign-in failed. Please try again.");
  return data.session.user;
}

export async function signOutCustomer(): Promise<void> {
  await supabase.auth.signOut();
}

