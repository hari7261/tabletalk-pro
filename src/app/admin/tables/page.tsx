"use client";
import {StaffMenu,useStaff} from "@/components/Access";
import { fetchRestaurantInfo } from "@/lib/services/restaurant";

import Link from "next/link";
import { ArrowLeft, CalendarCheck, Check, Copy, ExternalLink, LayoutGrid, MessageSquareHeart, Package, QrCode, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";


import { fetchRestaurantTables, subscribeToTableUpdates, type RestaurantTableData } from "@/lib/services/tables";

export default function TablesPage() {
  const staff=useStaff();
  const [tableList, setTableList] = useState<RestaurantTableData[]>([]);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [restaurantSlug, setRestaurantSlug] = useState<string>("");

  const loadTables = useCallback(() => {
    fetchRestaurantTables().then((data) => setTableList(data));
    fetchRestaurantInfo().then((info) => {
      if (info.slug) setRestaurantSlug(info.slug);
    });
  }, []);

  useEffect(() => {
    loadTables();
    const cleanup = subscribeToTableUpdates(loadTables);
    return cleanup;
  }, [loadTables]);

  const totalBookingsToday = tableList.reduce((sum, t) => sum + (t.todayBookings || 0), 0);
  const totalCapacity = tableList.reduce((sum, t) => sum + (t.seats || 0), 0);

  const copyLink = (token: string, tableNumber: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/r/${restaurantSlug}/table/${encodeURIComponent(token)}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedToken(token);
      toast.success(`Copied QR link for ${tableNumber}!`);
      setTimeout(() => setCopiedToken(null), 2000);
    });
  };

  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Top Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {staff.admin && (<Link
              href="/admin"
              aria-label="Back to Admin"
              className="press grid size-10 place-items-center rounded-full bg-card border border-border hover:bg-surface transition-colors"
            >
              <ArrowLeft className="size-5" />
            </Link>)}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">Floor & Tables</h1>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  Live
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                Manage restaurant tables & view today&apos;s orders
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StaffMenu/>
            <Link
              href="/admin/stock"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <Package className="size-4 text-primary" /> Stock & Menu
            </Link>
            {staff.feedback && (<Link
              href="/admin/feedback"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <MessageSquareHeart className="size-4 text-rose-500" /> Feedback
            </Link>)}
            {staff.kitchen && (<Link
              href="/kds"
              className="press inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-semibold text-background hover:opacity-90 transition-opacity"
            >
              Kitchen display
            </Link>)}
          </div>
        </div>

        {/* Quick Stats Banner */}
        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3">
          <div className="surface-card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <LayoutGrid className="size-4 text-primary" /> Total Tables
            </div>
            <p className="mt-1 text-2xl font-bold">{tableList.length}</p>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <CalendarCheck className="size-4 text-primary" /> Today&apos;s Orders
            </div>
            <p className="mt-1 text-2xl font-bold text-primary">{totalBookingsToday}</p>
          </div>

          <div className="surface-card col-span-2 sm:col-span-1 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Users className="size-4 text-primary" /> Total Seating
            </div>
            <p className="mt-1 text-2xl font-bold">{totalCapacity} seats</p>
          </div>
        </section>

        {/* Public Menu Link */}
        {restaurantSlug && (
          <section className="surface-card mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Public Menu Link
              </p>
              <p className="mt-0.5 truncate text-sm font-medium text-foreground">
                /{restaurantSlug}
              </p>
              <p className="text-xs text-muted-foreground">
                Customers can open this link directly to pick a table and browse the menu — no login required.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/${restaurantSlug}`;
                  navigator.clipboard.writeText(url).then(() => {
                    setCopiedToken("__public__");
                    toast.success("Copied public menu link!");
                    setTimeout(() => setCopiedToken(null), 2000);
                  });
                }}
                className="press inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:border-primary/50"
              >
                {copiedToken === "__public__" ? (
                  <>
                    <Check className="size-3.5 text-success" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" /> Copy link
                  </>
                )}
              </button>
              <a
                href={`/${restaurantSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="press inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
              >
                Open <ExternalLink className="size-3.5" />
              </a>
            </div>
          </section>
        )}

        {/* Table Cards Grid */}
        <div className="mt-8 grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tableList.map((t) => {
            const hasBookings = t.todayBookings > 0;
            const qrUrl = `/r/${restaurantSlug}/table/${encodeURIComponent(t.token)}`;

            return (
              <article
                key={t.id}
                className="surface-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">Dine-in</span>
                      <h2 className="text-xl font-bold tracking-tight text-foreground">{t.tableNumber}</h2>
                    </div>

                    {/* Bookings Today Badge */}
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${hasBookings
                        ? "bg-primary/10 text-primary border border-primary/20"
                        : "bg-surface text-muted-foreground border border-border"
                        }`}
                    >
                      <CalendarCheck className="size-3.5" />
                      <span>
                        {t.todayBookings} {t.todayBookings === 1 ? "order today" : "orders today"}
                      </span>
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="size-4 text-foreground/70" /> {t.seats} seats
                    </span>
                    <span className="font-mono text-[11px] bg-surface px-2 py-0.5 rounded border border-border">
                      {t.token}
                    </span>
                  </div>
                </div>

                {/* Table Actions */}
                <div className="mt-5 grid grid-cols-2 gap-2 pt-3 border-t border-border">
                  <Link
                    href={qrUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="press inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-card py-2 text-xs font-semibold hover:bg-surface transition-colors"
                  >
                    <QrCode className="size-3.5 text-primary" />
                    Open QR
                    <ExternalLink className="size-3 text-muted-foreground" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => copyLink(t.token, t.tableNumber)}
                    className="press inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-card py-2 text-xs font-semibold hover:bg-surface transition-colors"
                  >
                    {copiedToken === t.token ? (
                      <>
                        <Check className="size-3.5 text-success" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5 text-muted-foreground" /> Copy link
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}


