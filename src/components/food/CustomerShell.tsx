"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Receipt, ShoppingBag, UtensilsCrossed, User } from "lucide-react";
import type { ReactNode } from "react";

import { useCart } from "@/lib/cart-store";
import { inr } from "@/lib/menu-data";

const nav = [
  { href: "/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/track", label: "Track", icon: Receipt },
  { href: "/profile", label: "Profile", icon: User },
];

export function CustomerShell({ children }: { children: ReactNode }) {
  const { count, total } = useCart();
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-background pb-32">
      {children}

      {count > 0 && pathname !== "/cart" && pathname !== "/checkout" && (
        <div className="fixed inset-x-0 bottom-20 z-40 px-4">
          <Link
            href="/cart"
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
            const active = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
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
            href="/cart"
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