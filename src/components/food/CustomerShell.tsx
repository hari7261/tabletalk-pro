import { Link, useRouterState } from "@tanstack/react-router";
import { Heart, Receipt, ShoppingBag, UtensilsCrossed, User } from "lucide-react";
import type { ReactNode } from "react";

import { useCart } from "@/lib/cart-store";
import { inr } from "@/lib/menu-data";

const nav = [
  { to: "/menu", label: "Menu", icon: UtensilsCrossed },
  { to: "/track", label: "Track", icon: Receipt },
  { to: "/profile", label: "Profile", icon: User },
];

export function CustomerShell({ children }: { children: ReactNode }) {
  const { count, total } = useCart();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="min-h-screen bg-background pb-32">
      {children}

      {count > 0 && pathname !== "/cart" && pathname !== "/checkout" && (
        <div className="fixed inset-x-0 bottom-20 z-40 px-4">
          <Link
            to="/cart"
            className="press mx-auto flex max-w-lg items-center justify-between rounded-full bg-foreground px-5 py-3.5 text-background shadow-[var(--shadow-lift)] animate-[var(--animate-pop)]"
          >
            <span className="inline-flex items-center gap-2 text-sm font-semibold">
              <ShoppingBag className="size-4" />
              {count} item{count > 1 ? "s" : ""} · {inr(total)}
            </span>
            <span className="text-sm font-semibold">View cart →</span>
          </Link>
        </div>
      )}

      <nav className="glass-panel fixed inset-x-0 bottom-0 z-50 border-t">
        <div className="mx-auto flex max-w-lg items-center justify-around px-4 py-2.5">
          {nav.map((n) => {
            const active = pathname === n.to;
            return (
              <Link
                key={n.to}
                to={n.to}
                className={`flex flex-col items-center gap-1 rounded-2xl px-4 py-1.5 text-[11px] font-medium transition-colors ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <n.icon className="size-5" />
                {n.label}
              </Link>
            );
          })}
          <Link
            to="/cart"
            className={`relative flex flex-col items-center gap-1 rounded-2xl px-4 py-1.5 text-[11px] font-medium transition-colors ${
              pathname === "/cart" ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <ShoppingBag className="size-5" />
            Cart
            {count > 0 && (
              <span className="absolute -top-0.5 right-2 grid size-4 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                {count}
              </span>
            )}
          </Link>
        </div>
      </nav>
    </div>
  );
}

export function FavoriteHint() {
  return (
    <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <Heart className="size-3.5" /> Tap the heart to save a dish
    </p>
  );
}