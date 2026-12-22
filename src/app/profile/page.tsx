"use client";

import { AuthModal } from "@/components/auth/AuthModal";
import Link from "next/link";
import { CreditCard, Gift, Heart, LogOut, MapPin, Receipt, Settings, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { CustomerShell } from "@/components/food/CustomerShell";
import { useAuth } from "@/lib/auth-store";
import { useCart } from "@/lib/cart-store";
import { inr, type MenuItem } from "@/lib/menu-data";
import { fetchCustomerOrders, type CustomerOrderHistoryItem } from "@/lib/services/orders";
import { fetchMenuItems } from "@/lib/services/menu";

export default function ProfilePage() {
  const [open, setOpen] = useState(false);
  const { user, profile, logout, loading } = useAuth();
  const { favorites } = useCart();

  const [allMenu, setAllMenu] = useState<MenuItem[]>([]);
  const [pastOrders, setPastOrders] = useState<CustomerOrderHistoryItem[]>([]);

  useEffect(() => {
    fetchMenuItems().then((data) => setAllMenu(data));
    fetchCustomerOrders(user?.id).then((orders) => setPastOrders(orders));
  }, [user]);

  const favItems = allMenu.filter((m) => favorites.includes(m.id));
  const initials = profile?.name
    ? profile.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "G";

  if (!user) return (
    <CustomerShell>
      <main className="mx-auto max-w-md p-8">
        <h1 className="text-2xl font-bold">Your account</h1>
        <p className="my-3 text-muted-foreground">Verify your email with a one-time code to view your orders and receipts.</p>
        <button disabled={loading} onClick={()=>setOpen(true)} className="rounded-full bg-primary px-5 py-3 text-primary-foreground">Verify email with OTP</button>
        <AuthModal isOpen={open} onClose={()=>setOpen(false)} onSuccess={()=>setOpen(false)} />
      </main>
    </CustomerShell>
  );

  return (
    <CustomerShell>
      <header className="rounded-b-[2.5rem] bg-surface-warm px-4 pb-8 pt-10">
        <div className="mx-auto flex max-w-2xl items-center gap-4">
          <div className="grid size-16 place-items-center rounded-3xl gradient-warm text-xl font-bold text-primary-foreground shadow-[var(--shadow-lift)]">
            {initials}
          </div>
          <div>
            <h1 className="text-2xl font-bold">{profile?.name || "Dine-in Guest"}</h1>
            <p className="text-sm text-muted-foreground">{profile?.email || "Signed in"}</p>
          </div>
        </div>

        <div className="mx-auto mt-6 grid max-w-2xl grid-cols-3 gap-3">
          <Stat label="Orders" value={`${pastOrders.length}`} />
          <Stat label="Points" value={`${profile?.loyalty_points ?? 0}`} />
          <Stat label="Saved" value={inr(320)} />
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-6">
        <div className="surface-card p-5">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-secondary" /> Loyalty Program
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {profile?.loyalty_points ?? 0} points earned
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface">
            <div className="h-full hidden rounded-full gradient-warm" />
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
              <Receipt className="size-4 text-primary" /> Recent orders
            </h2>
            <Link href="/orders" className="text-xs font-semibold text-primary underline">
              View all
            </Link>
          </div>

          {pastOrders.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">No orders recorded yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {pastOrders.slice(0, 3).map((o) => (
                <li key={o.rawId} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium">{o.itemsSummary}</p>
                    <p className="text-xs text-muted-foreground">
                      {o.id} · Table {o.tableNumber} · {o.createdAt}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">{inr(o.grandTotal)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="surface-card p-5">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
            <Heart className="size-4 text-primary" /> Favourites
          </h2>
          {favItems.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Nothing saved yet.{" "}
              <Link href="/menu" className="text-primary underline">
                Find a dish you love
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {favItems.map((f) => (
                <li key={f.id} className="flex items-center gap-3">
                  <img src={f.image} alt={f.name} loading="lazy" width={800} height={800} className="size-12 rounded-xl object-cover" />
                  <span className="flex-1 text-sm font-medium">{f.name}</span>
                  <span className="text-sm text-muted-foreground">{inr(f.price)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {user && (
          <button
            type="button"
            onClick={async () => {
              await logout();
              toast.success("Signed out successfully");
            }}
            className="press flex w-full items-center justify-center gap-2 rounded-full border border-border bg-card py-3.5 text-sm font-semibold text-destructive hover:bg-destructive/10"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        )}
      </div>
    </CustomerShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card p-3 text-center shadow-[var(--shadow-soft)]">
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

