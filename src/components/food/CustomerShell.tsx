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
        <div className="fixed bottom-[84px] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md px-1">
          <Link
            href="/cart"
            className="press flex items-center justify-between rounded-full bg-slate-900 dark:bg-slate-50 px-5 py-3 text-slate-50 dark:text-slate-900 shadow-[0_12px_30px_rgba(0,0,0,0.25)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 duration-500"
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-semibold tracking-wide uppercase">
              <ShoppingBag className="size-4 animate-bounce" />
              {count} item{count > 1 ? "s" : ""} · {inr(total)}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1">
              View cart <span className="translate-x-0 group-hover:translate-x-1 transition-transform">→</span>
            </span>
          </Link>
        </div>
      )}

      <nav className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md">
        <div className="backdrop-blur-xl bg-white/70 dark:bg-slate-900/75 border border-white/30 dark:border-slate-800/50 shadow-[0_16px_40px_rgba(0,0,0,0.12)] rounded-full px-3 py-2 flex items-center justify-around transition-all duration-300">
          {nav.map((n) => {
            const active = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-full px-5 py-2.5 text-[10px] font-semibold tracking-wide uppercase transition-all duration-300 group ${active
                  ? "text-primary scale-105 font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
                  }`}
              >
                {active && (
                  <span className="absolute inset-0 bg-primary/10 dark:bg-primary/20 rounded-full -z-10 animate-in zoom-in-95 duration-300" />
                )}
                <n.icon className={`size-5 transition-transform duration-300 ${active ? "scale-110" : "group-hover:scale-110"}`} />
                <span>{n.label}</span>
                {active && (
                  <span className="absolute bottom-1.5 size-1 rounded-full bg-primary animate-pulse" />
                )}
              </Link>
            );
          })}

          <Link
            href="/cart"
            className={`relative flex flex-col items-center justify-center gap-1 rounded-full px-5 py-2.5 text-[10px] font-semibold tracking-wide uppercase transition-all duration-300 group ${pathname === "/cart"
              ? "text-primary scale-105 font-bold"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
              }`}
          >
            {pathname === "/cart" && (
              <span className="absolute inset-0 bg-primary/10 dark:bg-primary/20 rounded-full -z-10 animate-in zoom-in-95 duration-300" />
            )}
            <div className="relative">
              <ShoppingBag className={`size-5 transition-transform duration-300 ${pathname === "/cart" ? "scale-110" : "group-hover:scale-110"}`} />
              {count > 0 && (
                <span className="absolute -top-1.5 -right-2.5 grid min-w-4 h-4 px-1 place-items-center rounded-full bg-primary text-[8px] font-black text-white border-2 border-white dark:border-slate-900 shadow-md">
                  {count}
                </span>
              )}
            </div>
            <span>Cart</span>
            {pathname === "/cart" && (
              <span className="absolute bottom-1.5 size-1 rounded-full bg-primary animate-pulse" />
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