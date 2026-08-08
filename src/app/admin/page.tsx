"use client";

import Link from "next/link";
import {
  BarChart3,
  ChefHat,
  IndianRupee,
  LayoutGrid,
  Percent,
  ShoppingBag,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";

import { inr, type MenuItem } from "@/lib/menu-data";
import { fetchRevenueAnalytics, type DayRevenue } from "@/lib/services/analytics";
import { fetchMenuItems } from "@/lib/services/menu";
import { fetchKitchenOrders, subscribeToKitchenQueue, type KitchenOrderData } from "@/lib/services/orders";
import { fetchRestaurantTables, subscribeToTableUpdates } from "@/lib/services/tables";

export default function AdminPage() {
  const [orders, setOrders] = useState<KitchenOrderData[]>([]);
  const [tableList, setTableList] = useState<{ id: string; seats: number; status: string; guest?: string }[]>([]);
  const [revenueData, setRevenueData] = useState<DayRevenue[]>([]);
  const [topItems, setTopItems] = useState<MenuItem[]>([]);

  const loadData = useCallback(() => {
    fetchKitchenOrders().then((data) => setOrders(data));
    fetchRestaurantTables().then((data) => setTableList(data));
    fetchRevenueAnalytics().then((data) => setRevenueData(data));
    fetchMenuItems().then((data) => setTopItems(data.slice(0, 5)));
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

  const occupied = tableList.filter((t) => t.status === "occupied").length;

  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Saffron OS</p>
            <h1 className="mt-1 text-3xl font-bold">Today at Saffron & Co.</h1>
          </div>
          <div className="flex gap-2">
            <Link
              href="/kds"
              className="press inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-sm font-semibold text-background"
            >
              <ChefHat className="size-4" /> Kitchen display
            </Link>
            <Link
              href="/admin/tables"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-semibold"
            >
              <LayoutGrid className="size-4" /> Tables
            </Link>
          </div>
        </header>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi icon={<ShoppingBag className="size-5" />} label="Orders today" value={`${orders.length + 124}`} delta="+12% vs yesterday" />
          <Kpi icon={<IndianRupee className="size-5" />} label="Revenue" value={inr(76300)} delta="+18% vs yesterday" />
          <Kpi icon={<Users className="size-5" />} label="Tables occupied" value={`${occupied}/${tableList.length}`} delta="Live synced" />
          <Kpi icon={<Percent className="size-5" />} label="Avg. ticket" value={inr(596)} delta="+4% this week" />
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
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
              <UtensilsCrossed className="size-4 text-primary" /> Top selling dishes
            </h2>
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
                ["Menu items", `${topItems.length} live`],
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
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function Kpi({ icon, label, value, delta }: { icon: React.ReactNode; label: string; value: string; delta: string }) {
  return (
    <div className="surface-card p-5">
      <span className="grid size-10 place-items-center rounded-2xl bg-surface-warm text-primary">{icon}</span>
      <p className="mt-3 text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-success">{delta}</p>
    </div>
  );
}
