"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ChefHat,
  CreditCard,
  LayoutGrid,
  MessageSquareHeart,
  Package,
  Store,
} from "lucide-react";
import type { ReactNode } from "react";
import { StaffMenu, useStaff } from "@/components/Access";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: typeof BarChart3;
  show: boolean;
  exact?: boolean;
};

export function AdminNavbar({
  title,
  subtitle,
  actions,
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  const staff = useStaff();
  const pathname = usePathname();

  const items: NavItem[] = [
    { href: "/admin", label: "Overview", icon: BarChart3, show: staff.admin, exact: true },
    { href: "/admin/payments", label: "Payments", icon: CreditCard, show: staff.admin },
    { href: "/admin/tables", label: "Tables", icon: LayoutGrid, show: staff.admin },
    { href: "/admin/stock", label: "Stock", icon: Package, show: staff.admin },
    { href: "/admin/feedback", label: "Feedback", icon: MessageSquareHeart, show: staff.feedback },
    { href: "/kds", label: "Kitchen", icon: ChefHat, show: staff.kitchen },
  ].filter((item) => item.show);

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

  return (
    <div className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        {/* Top Row: Brand + Desktop Nav + Actions & StaffMenu */}
        <div className="flex h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={staff.admin ? "/admin" : "/kds"}
              className="grid size-10 shrink-0 place-items-center rounded-2xl gradient-warm text-primary-foreground shadow-[var(--shadow-soft)]"
              aria-label="Restaurant Home"
            >
              <Store className="size-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
                  {staff.name || "Restaurant"}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
              </div>
              {(title || subtitle) && (
                <p className="hidden truncate text-xs text-muted-foreground sm:block">
                  {title}
                  {title && subtitle ? " · " : ""}
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav
            aria-label="Restaurant navigation"
            className="hidden items-center gap-1 rounded-full border border-border/70 bg-surface p-1 lg:flex"
          >
            {items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-card/80 hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions + Staff Menu */}
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <StaffMenu />
          </div>
        </div>

        {/* Mobile / Tablet Horizontal Scrollable Nav */}
        <nav
          aria-label="Restaurant mobile navigation"
          className="flex items-center gap-1.5 overflow-x-auto pb-3 pt-0.5 lg:hidden no-scrollbar"
        >
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "border border-border/70 bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
