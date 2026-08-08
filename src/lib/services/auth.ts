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
          localStorage.removeItem("sb-tonjcillqwiuqmwtssad-auth-token");
          window.location.reload();
        }
      }
      return {
        id: user.id,
        name: user.user_metadata?.name || user.email?.split("@")[0] || "Dine-in Guest",
        email: user.email || "",
        loyalty_points: 100,
      };
    }

    return {
      id: data.id,
      name: data.name,
      email: data.email,
      phone: data.phone || undefined,
      avatar_url: data.avatar_url || undefined,
      loyalty_points: data.loyalty_points || 100,
    };
  } catch {
    return null;
  }
}

export async function signUpCustomer(params: { name: string; email: string; phone?: string }): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email: params.email,
      options: {
        data: {
          name: params.name,
          phone: params.phone || "",
        },
      },
    });

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Signup failed";
    return { success: false, error: msg };
  }
}

export async function verifyCustomerOtp(email: string, token: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: "email",
    });

    if (error) return { success: false, error: error.message };

    if (data?.user) {
      await (supabase.from("customer_profiles") as any).upsert({
        id: data.user.id,
        name: data.user.user_metadata?.name || data.user.email?.split("@")[0] || "Dine-in Guest",
        email: data.user.email || email,
        phone: data.user.user_metadata?.phone || null,
        loyalty_points: 100,
      });
    }

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "OTP verification failed";
    return { success: false, error: msg };
  }
}

/** Send a 6-digit OTP to the user's email (passwordless login). */
export async function sendOtp(email: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to send OTP";
    return { success: false, error: msg };
  }
}

export async function signInCustomer(email: string, password?: string): Promise<{ success: boolean; requiresOtp?: boolean; error?: string }> {
  try {
    if (password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { success: false, error: error.message };
      return { success: true };
    }

    // No password → send 6-digit OTP to email
    const otpRes = await sendOtp(email);
    if (!otpRes.success) return { success: false, error: otpRes.error };
    return { success: true, requiresOtp: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Login failed";
    return { success: false, error: msg };
  }
}

export async function signOutCustomer(): Promise<void> {
  await supabase.auth.signOut();
}
