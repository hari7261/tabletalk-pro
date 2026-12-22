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

export async function sendCustomerEmailOtp(params: {
  name: string;
  email: string;
}): Promise<void> {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  if (!name) throw Error("Enter your name.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw Error("Enter a valid email address.");
  }
  const res = await fetch("/api/auth/send-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Error(data?.error || "Could not send verification code. Try again.");
  }
}

export async function verifyCustomerEmailOtp(params: {
  name: string;
  email: string;
  token: string;
}) {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const otp = params.token.trim();
  if (!otp) throw Error("Enter the verification code sent to your email.");

  const res = await fetch("/api/auth/verify-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, otp }),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload?.accessToken || !payload?.refreshToken) {
    throw Error(payload?.error || "Invalid or expired code. Try again.");
  }

  const { data, error } = await supabase.auth.setSession({
    access_token: payload.accessToken,
    refresh_token: payload.refreshToken,
  });
  if (error) throw error;
  const user = data.session?.user ?? data.user;
  if (!user) throw Error("Could not establish verified session. Please try again.");
  return user;
}

// Staff / privileged password sign-in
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

