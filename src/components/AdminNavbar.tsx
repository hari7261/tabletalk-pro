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
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-4">
          {/* Left: Brand + Restaurant Name + Section */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={staff.admin ? "/admin" : "/kds"}
              className="flex shrink-0 items-center gap-2.5 text-foreground transition-opacity hover:opacity-85"
            >
              <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                <Store className="size-4" />
              </span>
              <span className="truncate text-sm font-semibold tracking-tight sm:text-base">
                {staff.name || "Restaurant"}
              </span>
            </Link>

            <Badge
              variant="outline"
              className="hidden shrink-0 items-center gap-1.5 border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 sm:inline-flex"
            >
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </Badge>

            {title && (
              <>
                <Separator orientation="vertical" className="hidden h-4 xl:block" />
                <span className="hidden truncate text-xs font-medium text-muted-foreground xl:inline">
                  {title}
                </span>
              </>
            )}
          </div>

          {/* Center: Clean Shadcn Tab-Bar Navigation (Desktop) */}
          <nav
            aria-label="Restaurant navigation"
            className="hidden h-full items-center gap-1 lg:flex"
          >
            {items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex h-14 items-center gap-2 px-3 text-sm font-medium transition-colors",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground")} />
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Page Actions + Account Menu */}
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <StaffMenu />
          </div>
        </div>

        {/* Mobile / Tablet Navigation Bar */}
        <nav
          aria-label="Restaurant mobile navigation"
          className="flex items-center gap-1 overflow-x-auto border-t border-border/60 py-2 lg:hidden no-scrollbar"
        >
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
