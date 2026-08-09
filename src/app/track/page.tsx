"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, ChefHat, ConciergeBell, Loader2, Receipt, XCircle } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";

import { CustomerShell } from "@/components/food/CustomerShell";
import { inr, type KitchenStage } from "@/lib/menu-data";
import { resolveShortOrderCode, subscribeToOrder } from "@/lib/services/orders";
import { fetchRestaurantInfo, type RestaurantInfo } from "@/lib/services/restaurant";
import { supabase } from "@/lib/supabase";

/* ── Stages must match what the KDS uses ── */
const stages: { key: KitchenStage; label: string; detail: string; icon: typeof Receipt }[] = [
  { key: "received",  label: "Received",  detail: "Kitchen accepted your order",           icon: Receipt },
  { key: "preparing", label: "Preparing", detail: "Chef is prepping your dishes",          icon: ChefHat },
  { key: "ready",     label: "Ready",     detail: "Plated and ready to leave the pass",    icon: ConciergeBell },
  { key: "served",    label: "Served",    detail: "Enjoy your meal!",                      icon: Check },
];

const stageIndexMap: Record<string, number> = {};
stages.forEach((s, i) => { stageIndexMap[s.key] = i; });

interface OrderItem {
  name: string;
  qty: number;
  price: number;
  options?: string[];
}

interface OrderSnapshot {
  tableNumber: string;
  stage: KitchenStage;
  items: OrderItem[];
  grandTotal: number;
  paymentMethod: string;
}

/** Fetch the current order from the database by orderId (supports #ABCDEF short format) */
async function fetchOrderSnapshot(orderId: string): Promise<OrderSnapshot | null> {
  try {
    const cleanId = orderId.replace("#", "").toLowerCase();

    const resolvedId = await resolveShortOrderCode(cleanId);
    if (!resolvedId) return null;

    const { data: order, error } = await (supabase.from("orders") as any)
      .select(`
        id,
        table_number,
        kitchen_stage,
        grand_total,
        payment_method,
        order_items (
          item_title,
          quantity,
          unit_price,
          options_price,
          selected_options
        )
      `)
      .eq("id", resolvedId)
      .maybeSingle();

    if (error || !order) return null;

    return {
      tableNumber: order.table_number,
      stage: order.kitchen_stage as KitchenStage,
      items: (order.order_items || []).map((i: any) => ({
        name: i.item_title,
        qty: i.quantity,
        price: (Number(i.unit_price) + Number(i.options_price || 0)) * i.quantity,
        options: i.selected_options || [],
      })),
      grandTotal: Number(order.grand_total),
      paymentMethod: order.payment_method,
    };
  } catch {
    return null;
  }
}

function TrackContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId") || "";

  const [step, setStep] = useState(0);
  const [order, setOrder] = useState<OrderSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState<RestaurantInfo>({
    name: "",
    tagline: "",
    address: "",
    table: "",
    rating: 0,
    reviews: 0,
  });

  // ── 1. Load restaurant info ──
  useEffect(() => {
    fetchRestaurantInfo().then((res) => setRestaurant(res));
  }, []);

  // ── 2. Fetch current order state from DB (not hardcoded) ──
  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }

    fetchOrderSnapshot(orderId).then((snap) => {
      if (snap) {
        setOrder(snap);
        const idx = stageIndexMap[snap.stage];
        if (idx !== undefined) setStep(idx);
      }
      setLoading(false);
    });
  }, [orderId]);

  // ── 3. Subscribe to Supabase Realtime for live kitchen updates (KDS pushes here) ──
  useEffect(() => {
    if (!orderId) return;

    const cleanup = subscribeToOrder(orderId, (newStage: KitchenStage) => {
      const idx = stageIndexMap[newStage];
      if (idx !== undefined) {
        setStep(idx);
        setOrder((prev) => prev ? { ...prev, stage: newStage } : prev);
        const stageObj = stages[idx];
        if (stageObj) {
          toast.success(stageObj.label, { description: stageObj.detail });
        }
      }
    });
    return cleanup;
  }, [orderId]);

  // NO demo timer — only real updates from the kitchen

  const progress = stages.length > 1 ? (step / (stages.length - 1)) * 100 : 0;
  const tableNumber = order?.tableNumber || restaurant.table || "—";

  if (loading) {
    return (
      <CustomerShell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      </CustomerShell>
    );
  }

  if (!orderId || !order) {
    return (
      <CustomerShell>
        <div className="mx-auto max-w-2xl px-4 pt-16 text-center">
          <XCircle className="mx-auto size-12 text-muted-foreground" />
          <h1 className="mt-4 text-xl font-bold">Order not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We couldn't find an order with ID "{orderId}". It may have expired or the link is incorrect.
          </p>
          <Link
            href="/menu"
            className="press mt-6 inline-flex items-center justify-center rounded-full bg-primary px-8 py-3 text-sm font-semibold text-primary-foreground"
          >
            Browse menu
          </Link>
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 pt-8 pb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Order {orderId}</p>
        <h1 className="mt-1 text-2xl font-bold">
          {step === stages.length - 1 ? "Served — enjoy! 🎉" : "Your food is on its way"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Table {tableNumber} · {restaurant.name || "Restaurant"} · Live updates from kitchen
        </p>

        {/* ── Progress bar ── */}
        <div className="surface-card mt-6 p-5">
          <div className="h-2 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full gradient-warm transition-all duration-700 ease-out"
              style={{ width: `${Math.max(progress, 6)}%` }}
            />
          </div>

          {/* ── Stage timeline ── */}
          <ol className="mt-6 space-y-5">
            {stages.map((s, i) => {
              const done = i <= step;
              const active = i === step;
              return (
                <li key={s.key} className="flex items-start gap-4">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-2xl transition-all duration-300 ${
                      done ? "gradient-warm text-primary-foreground shadow-warm" : "bg-surface text-muted-foreground"
                    } ${active ? "scale-110" : ""}`}
                  >
                    <s.icon className="size-5" />
                  </span>
                  <div className="pt-1">
                    <p className={`text-sm font-semibold ${done ? "" : "text-muted-foreground"}`}>{s.label}</p>
                    <p className="text-xs text-muted-foreground">{s.detail}</p>
                  </div>
                  {active && step < stages.length - 1 && (
                    <span className="ml-auto flex items-center gap-1.5 self-center rounded-full bg-surface-warm px-3 py-1 text-[11px] font-semibold text-primary">
                      <span className="relative flex size-2">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                        <span className="relative inline-flex size-2 rounded-full bg-primary" />
                      </span>
                      Live
                    </span>
                  )}
                  {((done && i < step) || (active && step === stages.length - 1)) && (
                    <Check className="ml-auto size-4 shrink-0 self-center text-success" />
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* ── Order items from DB ── */}
        <div className="surface-card mt-4 p-5">
          <h2 className="text-sm font-semibold">Order items</h2>
          <ul className="mt-3 divide-y divide-border">
            {order.items.map((item, i) => (
              <li key={i} className="py-2.5 text-sm border-b border-border/50 last:border-b-0">
                <div className="flex items-center justify-between">
                  <span>
                    <span className="font-medium">{item.name}</span>
                    <span className="ml-1.5 text-muted-foreground">×{item.qty}</span>
                  </span>
                  <span className="font-semibold">{inr(item.price)}</span>
                </div>
                {item.options && item.options.length > 0 && (
                  <p className="mt-0.5 text-xs text-muted-foreground pl-2 border-l-2 border-primary/30">
                    {item.options.join(" · ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            <span className="text-sm font-semibold">Total</span>
            <span className="text-base font-bold">{inr(order.grandTotal)}</span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground capitalize">
            Payment: {order.paymentMethod === "counter" ? "Pay at counter" : order.paymentMethod}
          </p>
        </div>

        {/* ── Actions ── */}
        <Link
          href="/menu"
          className="press mt-5 flex w-full items-center justify-center rounded-full border border-border bg-card py-3.5 text-sm font-semibold"
        >
          Order something else
        </Link>
      </div>
    </CustomerShell>
  );
}

export default function TrackPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="size-8 animate-spin text-primary" /></div>}>
      <TrackContent />
    </Suspense>
  );
}
