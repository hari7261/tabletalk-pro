"use client";

import Link from "next/link";
import {
  BarChart3,
  CalendarCheck,
  ChefHat,
  IndianRupee,
  LayoutGrid,
  MessageSquareHeart,
  Package,
  Percent,
  ShoppingBag,
  Star,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";

import { inr, type MenuItem } from "@/lib/menu-data";
import { supabase } from "@/lib/supabase";
import { fetchRevenueAnalytics, type DayRevenue } from "@/lib/services/analytics";
import { fetchMenuItems } from "@/lib/services/menu";
import { fetchKitchenOrders, subscribeToKitchenQueue, type KitchenOrderData } from "@/lib/services/orders";
import { fetchRestaurantTables, subscribeToTableUpdates, type RestaurantTableData } from "@/lib/services/tables";

import { fetchRestaurantInfo } from "@/lib/services/restaurant";

export default function AdminPage() {
  const [orders, setOrders] = useState<KitchenOrderData[]>([]);
  const [tableList, setTableList] = useState<RestaurantTableData[]>([]);
  const [revenueData, setRevenueData] = useState<DayRevenue[]>([]);
  const [topItems, setTopItems] = useState<MenuItem[]>([]);
  const [allItemsCount, setAllItemsCount] = useState(0);
  const [restaurantName, setRestaurantName] = useState("Restaurant");
  const [todayMetrics, setTodayMetrics] = useState({ revenue: 0, ordersCount: 0, avgTicket: 0 });

  const loadData = useCallback(() => {
    fetchRestaurantInfo().then((r) => setRestaurantName(r.name));
    fetchKitchenOrders().then((data) => setOrders(data));
    fetchRestaurantTables().then((data) => setTableList(data));
    fetchRevenueAnalytics().then((data) => setRevenueData(data));
    fetchMenuItems().then((data) => {
      setAllItemsCount(data.length);
      setTopItems(data.slice(0, 5));
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    (supabase.from("orders") as any)
      .select("grand_total")
      .gte("created_at", today.toISOString())
      .then(({ data }: { data: { grand_total: number }[] | null }) => {
        if (data && data.length > 0) {
          const rev = data.reduce((sum, o) => sum + Number(o.grand_total || 0), 0);
          const count = data.length;
          setTodayMetrics({
            revenue: rev,
            ordersCount: count,
            avgTicket: Math.round(rev / count),
          });
        } else {
          setTodayMetrics({ revenue: 0, ordersCount: 0, avgTicket: 0 });
        }
      });
  }, []);

  useEffect(() => {
    loadData();
    const unsub1 = subscribeToKitchenQueue(loadData);
    const unsub2 = subscribeToTableUpdates(loadData);
    return () => {
      unsub1();
      unsub2();
    };
  }, [loadData]);

  const totalBookingsToday = tableList.reduce((acc, t) => acc + (t.todayBookings || 0), 0);

  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Restaurant OS</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">Today at {restaurantName}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/kds"
              className="press inline-flex items-center gap-2 rounded-full bg-foreground px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-background hover:opacity-90 transition-opacity"
            >
              <ChefHat className="size-4" /> Kitchen display
            </Link>
            <Link
              href="/admin/tables"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <LayoutGrid className="size-4" /> Tables
            </Link>
            <Link
              href="/admin/stock"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <Package className="size-4 text-primary" /> Stock
            </Link>
            <Link
              href="/admin/feedback"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <MessageSquareHeart className="size-4 text-rose-500" /> Feedback
            </Link>
          </div>
        </header>

        <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <Kpi
            icon={<ShoppingBag className="size-5" />}
            label="Orders today"
            value={`${todayMetrics.ordersCount}`}
            delta="Live from database"
          />
          <Kpi
            icon={<IndianRupee className="size-5" />}
            label="Revenue today"
            value={inr(todayMetrics.revenue)}
            delta="Live from database"
          />
          <Kpi
            icon={<CalendarCheck className="size-5" />}
            label="Table bookings today"
            value={`${totalBookingsToday}`}
            delta={`${tableList.length} tables active`}
          />
          <Kpi
            icon={<Percent className="size-5" />}
            label="Avg. ticket"
            value={inr(todayMetrics.avgTicket)}
            delta="Per table order"
          />
        </section>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <section className="surface-card p-5 lg:col-span-2">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
              <BarChart3 className="size-4 text-primary" /> Revenue this week
            </h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} stroke="var(--muted-foreground)" fontSize={12} />
                  <Tooltip
                    cursor={{ fill: "var(--surface)" }}
                    contentStyle={{
                      borderRadius: 16,
                      border: "1px solid var(--border)",
                      background: "var(--card)",
                    }}
                    formatter={(v: number) => inr(v)}
                  />
                  <Bar dataKey="revenue" fill="var(--primary)" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="surface-card p-5">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
              <ChefHat className="size-4 text-primary" /> Kitchen queue ({orders.length})
            </h2>
            <ul className="mt-3 space-y-3">
              {orders.slice(0, 4).map((o) => (
                <li key={o.id} className="rounded-2xl bg-surface p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      {o.id} · {o.table}
                    </span>
                    <span className="text-[11px] capitalize text-muted-foreground">{o.stage}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="surface-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                <UtensilsCrossed className="size-4 text-primary" /> Top selling dishes
              </h2>
              <Link
                href="/admin/stock"
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
              >
                Manage stock →
              </Link>
            </div>
            <ul className="mt-3 divide-y divide-border">
              {topItems.map((m, i) => (
                <li key={m.id} className="flex items-center gap-3 py-3">
                  <span className="w-4 text-sm text-muted-foreground">{i + 1}</span>
                  <img src={m.image} alt={m.name} loading="lazy" width={800} height={800} className="size-10 rounded-xl object-cover" />
                  <span className="flex-1 truncate text-sm font-medium">{m.name}</span>
                  <span className="text-sm font-semibold">{inr(m.price)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface-card p-5">
            <h2 className="text-sm font-semibold">Operations</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              {[
                ["Menu items", `${allItemsCount} active`],
                ["Categories", "11 active"],
                ["Coupons", "2 running"],
                ["Staff on shift", "9"],
                ["Customers today", "214"],
                ["Avg. prep time", "16 min"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-surface p-4">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="mt-1 font-semibold">{value}</p>
                </div>
              ))}
              <Link
                href="/admin/feedback"
                className="press col-span-2 flex items-center justify-between rounded-2xl bg-surface hover:bg-surface-warm p-4 border border-border/60 hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-xl bg-amber-500/10 text-amber-500 grid place-items-center">
                    <Star className="size-4 fill-amber-500" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Guest Feedback & Reviews</p>
                    <p className="font-semibold text-sm">View all ratings & comments</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-primary">Open →</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function Kpi({ icon, label, value, delta }: { icon: React.ReactNode; label: string; value: string; delta: string }) {
  return (
    <div className="surface-card p-4 sm:p-5">
      <span className="grid size-9 sm:size-10 place-items-center rounded-2xl bg-surface-warm text-primary">{icon}</span>
      <p className="mt-2 sm:mt-3 text-xs sm:text-sm text-muted-foreground">{label}</p>
      <p className="text-xl sm:text-2xl font-bold">{value}</p>
      <p className="mt-1 text-[11px] sm:text-xs text-success">{delta}</p>
    </div>
  );
}
