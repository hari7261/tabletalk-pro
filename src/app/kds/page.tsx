"use client";

import Link from "next/link";
import { ArrowLeft, Clock, Flame, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { fetchRestaurantInfo } from "@/lib/services/restaurant";
import { type KitchenStage } from "@/lib/menu-data";
import { fetchKitchenOrders, subscribeToKitchenQueue, updateOrderStage, type KitchenOrderData } from "@/lib/services/orders";

const flow: Record<KitchenStage, { next?: KitchenStage; action: string }> = {
  received: { next: "preparing", action: "Accept" },
  preparing: { next: "ready", action: "Mark ready" },
  ready: { next: "served", action: "Mark served" },
  served: { action: "Completed" },
  cancelled: { action: "Cancelled" },
};

const stageStyles: Record<KitchenStage, string> = {
  received: "bg-info text-info-foreground",
  preparing: "bg-secondary text-secondary-foreground",
  ready: "bg-success text-success-foreground",
  served: "bg-surface text-muted-foreground",
  cancelled: "bg-destructive text-destructive-foreground",
};

export default function KdsPage() {
  const [orders, setOrders] = useState<KitchenOrderData[]>([]);
  const [restaurantName, setRestaurantName] = useState("Restaurant");
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const loadOrders = useCallback(() => {
    fetchRestaurantInfo().then((info) => setRestaurantName(info.name));
    fetchKitchenOrders().then((data) => setOrders(data));
  }, []);

  useEffect(() => {
    loadOrders();
    const cleanup = subscribeToKitchenQueue(loadOrders);
    return cleanup;
  }, [loadOrders]);

  const advance = useCallback(
    async (id: string) => {
      const target = orders.find((o) => o.id === id);
      if (!target) return;
      const next = flow[target.stage].next;
      if (!next || pendingRef.current.has(id)) return;

      const snapshot = orders;
      const optimistic = (prev: KitchenOrderData[]) =>
        prev.map((o) => (o.id === id ? { ...o, stage: next } : o));

      pendingRef.current.add(id);
      setPendingIds((prev) => new Set(prev).add(id));
      setOrders(optimistic);

      const res = await updateOrderStage(id, next);

      pendingRef.current.delete(id);
      setPendingIds((prev) => {
        const nextSet = new Set(prev);
        nextSet.delete(id);
        return nextSet;
      });

      if (!res.success) {
        setOrders(snapshot);
        toast.error(`Couldn't move ${id} to ${next}`, {
          description: res.error || "Kitchen may be offline.",
        });
        loadOrders();
        return;
      }

      toast.success(`${id} → ${next}`, { description: `Table ${target.table}` });
    },
    [orders, loadOrders]
  );

  return (
    <main className="min-h-screen bg-surface px-4 py-6 lg:px-8">
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/admin" aria-label="Back to dashboard" className="press grid size-10 place-items-center rounded-full bg-card">
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Kitchen Display</h1>
            <p className="text-sm text-muted-foreground">Live tickets · {restaurantName}</p>
          </div>
        </div>
        <div className="flex gap-2 text-sm">
          {(["received", "preparing", "ready", "served"] as KitchenStage[]).map((s) => (
            <span key={s} className={`rounded-full px-3 py-1.5 font-semibold capitalize ${stageStyles[s]}`}>
              {orders.filter((o) => o.stage === s).length} {s}
            </span>
          ))}
        </div>
      </header>

      <div className="mx-auto mt-6 grid max-w-7xl gap-4 md:grid-cols-2 xl:grid-cols-3">
        {orders.map((o) => (
          <article key={o.id} className="surface-card flex flex-col p-5 animate-[var(--animate-fade-up)]">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">#{o.id.slice(0,8).toUpperCase()}</h2>
                <p className="text-sm text-muted-foreground">Table {o.table}</p>
              </div>
              <span className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${stageStyles[o.stage]}`}>
                {o.stage}
              </span>
            </div>

            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5" /> {o.placed}
            </p>

            <ul className="mt-4 flex-1 space-y-2.5">
              {o.items.map((it) => (
                <li key={it.name} className="rounded-2xl bg-surface px-4 py-3">
                  <p className="text-lg font-semibold">
                    {it.qty} × {it.name}
                  </p>
                  {it.note && (
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-primary">
                      <Flame className="size-3.5" /> {it.note}
                    </p>
                  )}
                </li>
              ))}
            </ul>

            <button
              type="button"
              disabled={o.stage === "served" || o.stage === "cancelled" || pendingIds.has(o.id)}
              onClick={() => advance(o.id)}
              className="press mt-5 flex items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-base font-semibold text-primary-foreground disabled:bg-surface disabled:text-muted-foreground"
            >
              {pendingIds.has(o.id) && <Loader2 className="size-5 animate-spin" />}
              {pendingIds.has(o.id) ? "Updating..." : flow[o.stage].action}
            </button>
          </article>
        ))}
      </div>
    </main>
  );
}

