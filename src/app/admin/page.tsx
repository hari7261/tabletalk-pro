"use client";
import {StaffMenu,useStaff} from "@/components/Access";

import Link from "next/link";
import {
  BarChart3,
  CalendarCheck,
  ChefHat,
  CreditCard,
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

import { fetchRevenueAnalytics, type DayRevenue } from "@/lib/services/analytics";
import { db } from "@/lib/venue";
import { fetchKitchenOrders, type KitchenOrderData } from "@/lib/services/orders";
import { fetchRestaurantTables, subscribeToTableUpdates, type RestaurantTableData } from "@/lib/services/tables";



export default function AdminPage() {
  const staff=useStaff();
  const [orders, setOrders] = useState<KitchenOrderData[]>([]);
  const [tableList, setTableList] = useState<RestaurantTableData[]>([]);
  const [revenueData, setRevenueData] = useState<DayRevenue[]>([]);
  const [unavailable,fail]=useState(false);
  const [topItems, setTopItems] = useState<Pick<MenuItem,"id"|"name"|"image"|"price">[]>([]);
  const [allItemsCount, setAllItemsCount] = useState(0);
  const [todayMetrics, setTodayMetrics] = useState({ revenue: 0, ordersCount: 0, avgTicket: 0 });

  const loadData = useCallback(() => {
    if (staff.kitchen) fetchKitchenOrders().then((data) => setOrders(data));
    fetchRestaurantTables().then((data) => setTableList(data));
    fetchRevenueAnalytics().then(data=>{
      fail(false);
      setRevenueData(data);
      const {revenue,orders}=data[6];
      setTodayMetrics({revenue,ordersCount:orders,avgTicket:orders?Math.round(revenue/orders):0});
    }).catch(()=>{fail(true);setRevenueData([])});
  }, [staff.kitchen]);

  useEffect(() => {
    let live=true;
    let timer:ReturnType<typeof setTimeout>;
    const refresh=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{if(live)loadData()},180);
    };
    loadData();
    // Orders and tables already share a realtime subscription.
    const unsubscribe=subscribeToTableUpdates(refresh,staff.r);
    db.from("menu_items").select("id,name,image_url,price",{count:"exact"})
      .eq("restaurant_id",staff.r).order("name").limit(5)
      .then(({data,count}:{data:{id:string;name:string;image_url:string;price:number}[]|null;count:number|null})=>{
        if(!live||!data)return;
        setAllItemsCount(count??data.length);
        setTopItems(data.map(item=>({...item,image:item.image_url,price:Number(item.price)})));
      });
    return ()=>{live=false;clearTimeout(timer);unsubscribe()};
  }, [loadData,staff.r]);

  const totalBookingsToday = tableList.reduce((acc, t) => acc + (t.todayBookings || 0), 0);

  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">{staff.name}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StaffMenu/>
            {staff.kitchen && (<Link
              href="/kds"
              className="press inline-flex items-center gap-2 rounded-full bg-foreground px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-background hover:opacity-90 transition-opacity"
            >
              <ChefHat className="size-4" /> Kitchen display
            </Link>)}
            <Link
              href="/admin/payments"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <CreditCard className="size-4 text-primary" /> Payments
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
            {staff.feedback && (<Link
              href="/admin/feedback"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <MessageSquareHeart className="size-4 text-rose-500" /> Feedback
            </Link>)}
          </div>
        </header>

        <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <Kpi
            icon={<ShoppingBag className="size-5" />}
            label="Paid orders today"
            value={unavailable?"Unavailable":String(todayMetrics.ordersCount)}
          />
          <Kpi
            icon={<IndianRupee className="size-5" />}
            label="Revenue today"
            value={unavailable?"Unavailable":inr(todayMetrics.revenue)}
          />
          <Kpi
            icon={<CalendarCheck className="size-5" />}
            label="Table orders today"
            value={`${totalBookingsToday}`}
            delta={`Active tables · ${tableList.filter(t=>t.active).length}`}
          />
          <Kpi
            icon={<Percent className="size-5" />}
            label="Avg. ticket"
            value={unavailable?"Unavailable":inr(todayMetrics.avgTicket)}
            delta="Per paid order"
          />
        </section>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <section className={staff.kitchen ? "surface-card p-5 lg:col-span-2" : "surface-card p-5 lg:col-span-3"}>
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
              <BarChart3 className="size-4 text-primary" /> Paid sales · Last 7 days (IST)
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

          {staff.kitchen && <section className="surface-card p-5">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
              <ChefHat className="size-4 text-primary" /> Kitchen queue ({orders.length})
            </h2>
            <ul className="mt-3 space-y-3">
              {orders.slice(0, 4).map((o) => (
                <li key={o.id} className="rounded-2xl bg-surface p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      #{o.id.slice(0,8)} · {o.table}
                    </span>
                    <span className="text-[11px] capitalize text-muted-foreground">{o.stage}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          </section>}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="surface-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                <UtensilsCrossed className="size-4 text-primary" /> Menu preview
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
                ["Menu items", String(allItemsCount)],
                ...(staff.kitchen ? [["Kitchen queue",String(orders.length)]] : []),
                ["Tables",String(tableList.length)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-surface p-4">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="mt-1 font-semibold">{value}</p>
                </div>
              ))}
              {staff.feedback && (<Link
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
              </Link>)}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function Kpi({ icon, label, value, delta }: { icon: React.ReactNode; label: string; value: string; delta?: string }) {
  return (
    <div className="surface-card p-4 sm:p-5">
      <span className="grid size-9 sm:size-10 place-items-center rounded-2xl bg-surface-warm text-primary">{icon}</span>
      <p className="mt-2 sm:mt-3 text-xs sm:text-sm text-muted-foreground">{label}</p>
      <p className="text-xl sm:text-2xl font-bold">{value}</p>
      {delta && <p className="mt-1 text-[11px] sm:text-xs text-muted-foreground">{delta}</p>}
    </div>
  );
}


