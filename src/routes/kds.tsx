import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, Flame } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { kitchenOrders, type KitchenStage } from "@/lib/menu-data";

export const Route = createFileRoute("/kds")({
  head: () => ({
    meta: [
      { title: "Kitchen Display — Saffron OS" },
      { name: "description", content: "Fullscreen kitchen display with live tickets, timers and one-tap status." },
      { property: "og:title", content: "Kitchen Display — Saffron OS" },
      { property: "og:description", content: "Live kitchen tickets with one-tap accept, prepare, ready and served." },
    ],
  }),
  component: KdsPage,
});

const flow: Record<KitchenStage, { next?: KitchenStage; action: string }> = {
  received: { next: "preparing", action: "Accept" },
  preparing: { next: "ready", action: "Mark ready" },
  ready: { next: "served", action: "Mark served" },
  served: { action: "Completed" },
};

const stageStyles: Record<KitchenStage, string> = {
  received: "bg-info text-info-foreground",
  preparing: "bg-secondary text-secondary-foreground",
  ready: "bg-success text-success-foreground",
  served: "bg-surface text-muted-foreground",
};

function KdsPage() {
  const [orders, setOrders] = useState(kitchenOrders);

  const advance = (id: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== id) return o;
        const next = flow[o.stage].next;
        if (!next) return o;
        toast.success(`${o.id} → ${next}`, { description: `Table ${o.table}` });
        return { ...o, stage: next };
      }),
    );
  };

  return (
    <main className="min-h-screen bg-surface px-4 py-6 lg:px-8">
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/admin" aria-label="Back to dashboard" className="press grid size-10 place-items-center rounded-full bg-card">
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Kitchen Display</h1>
            <p className="text-sm text-muted-foreground">Live tickets · Saffron & Co.</p>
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
                <h2 className="text-2xl font-bold">{o.id}</h2>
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
              disabled={o.stage === "served"}
              onClick={() => advance(o.id)}
              className="press mt-5 rounded-full bg-primary py-3.5 text-base font-semibold text-primary-foreground disabled:bg-surface disabled:text-muted-foreground"
            >
              {flow[o.stage].action}
            </button>
          </article>
        ))}
      </div>
    </main>
  );
}