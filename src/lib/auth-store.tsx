"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";

import { getCurrentCustomerProfile, signOutCustomer, type CustomerProfileData } from "@/lib/services/auth";
import { supabase } from "@/lib/supabase";

interface AuthContextValue {
  user: User | null;
  profile: CustomerProfileData | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    const prof = await getCurrentCustomerProfile();
    setProfile(prof);
  };

  useEffect(() => {
    let mounted = true;

    supabase.auth.getUser().then(({ data: { user }, error }) => {
      if (mounted) {
        const hasToken = typeof window !== "undefined" && Object.keys(localStorage).some(k => k.startsWith("sb-") && k.endsWith("-auth-token"));
        
        if (error || (!user && hasToken)) {
          supabase.auth.signOut().then(() => {
            if (typeof window !== "undefined") {
              const tokenKey = Object.keys(localStorage).find(k => k.startsWith("sb-") && k.endsWith("-auth-token"));
              if (tokenKey) localStorage.removeItem(tokenKey);
            }
            if (mounted) {
              setUser(null);
              setProfile(null);
              setLoading(false);
            }
          });
          return;
        }

        setUser(user);
        if (user) {
          getCurrentCustomerProfile().then((prof) => {
            if (mounted) setProfile(prof);
          });
        }
        setLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      const currentUser = session?.user || null;
      setUser(currentUser);
      if (currentUser) {
        const prof = await getCurrentCustomerProfile();
        if (mounted) setProfile(prof);
      } else {
        if (mounted) setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const logout = async () => {
    await signOutCustomer();
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, refreshProfile, logout }}>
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
