"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";

import {
  getCurrentCustomerProfile,
  signOutCustomer,
  type CustomerProfileData,
} from "@/lib/services/auth";
import { supabase } from "@/lib/supabase";

interface AuthContextValue {
  user: User | null;
  profile: CustomerProfileData | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  staff = false,
}: {
  children: ReactNode;
  staff?: boolean;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    const prof = await getCurrentCustomerProfile();
    setProfile(prof);
  };

  useEffect(() => {
    let mounted = true;

    // INITIAL_SESSION and subsequent sign-in events are emitted by the same client.
    // Keep profile reads out of the staff authorization path.
    let currentId: string | undefined;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const next = session?.user ?? null;
      setUser(next);
      setLoading(false);
      if (next?.id === currentId && event !== "USER_UPDATED") return;
      currentId = next?.id;
      setProfile(null);
      if (!next || staff) return;
      setTimeout(async () => {
        if (!mounted || currentId !== next.id) return;
        const profile = await getCurrentCustomerProfile();
        if (mounted && currentId === next.id) setProfile(profile);
      }, 0);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [staff]);

  const logout = async () => {
    await signOutCustomer();
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, refreshProfile, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
