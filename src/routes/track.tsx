import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChefHat, ConciergeBell, CookingPot, Receipt } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { CustomerShell } from "@/components/food/CustomerShell";
import { inr, restaurant } from "@/lib/menu-data";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "Live order tracking — Saffron & Co." },
      { name: "description", content: "Follow your order from the kitchen to your table in real time." },
      { property: "og:title", content: "Live order tracking — Saffron & Co." },
      { property: "og:description", content: "Received, preparing, cooking, ready, served — live at your table." },
    ],
  }),
  component: TrackPage,
});

const stages = [
  { label: "Received", detail: "Kitchen accepted your order", icon: Receipt },
  { label: "Preparing", detail: "Ingredients being prepped", icon: ChefHat },
  { label: "Cooking", detail: "On the fire right now", icon: CookingPot },
  { label: "Ready", detail: "Plated and ready to leave the pass", icon: ConciergeBell },
  { label: "Served", detail: "Enjoy your meal!", icon: Check },
];

function TrackPage() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (step >= stages.length - 1) return;
    const t = setTimeout(() => {
      setStep((s) => {
        const next = s + 1;
        const stage = stages[next];
        if (stage) toast.success(stage.label, { description: stage.detail });
        return next;
      });
    }, 4000);
    return () => clearTimeout(t);
  }, [step]);

  const progress = (step / (stages.length - 1)) * 100;

  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 pt-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Order #4826</p>
        <h1 className="mt-1 text-2xl font-bold">
          {step === stages.length - 1 ? "Served — enjoy!" : "Your food is on its way"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Table {restaurant.table} · {restaurant.name} · Paid {inr(1284)}
        </p>

        <div className="surface-card mt-6 p-5">
          <div className="h-2 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full gradient-warm transition-all duration-700"
              style={{ width: `${Math.max(progress, 6)}%` }}
            />
          </div>

          <ol className="mt-6 space-y-5">
            {stages.map((s, i) => {
              const done = i <= step;
              const active = i === step;
              return (
                <li key={s.label} className="flex items-start gap-4">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-2xl transition-colors ${
                      done ? "gradient-warm text-primary-foreground" : "bg-surface text-muted-foreground"
                    } ${active ? "animate-[var(--animate-pop)]" : ""}`}
                  >
                    <s.icon className="size-5" />
                  </span>
                  <div className="pt-1">
                    <p className={`text-sm font-semibold ${done ? "" : "text-muted-foreground"}`}>{s.label}</p>
                    <p className="text-xs text-muted-foreground">{s.detail}</p>
                  </div>
                  {active && (
                    <span className="ml-auto self-center rounded-full bg-surface-warm px-3 py-1 text-[11px] font-semibold text-primary">
                      Live
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <div className="surface-card mt-4 p-5">
          <h2 className="text-sm font-semibold">Your items</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li className="flex justify-between">
              <span>2 × Hyderabadi Dum Biryani</span>
              <span>{inr(938)}</span>
            </li>
            <li className="flex justify-between">
              <span>2 × Masala Lemonade</span>
              <span>{inr(298)}</span>
            </li>
          </ul>
        </div>

        <Link
          to="/menu"
          className="press mt-5 flex w-full items-center justify-center rounded-full border border-border bg-card py-3.5 text-sm font-semibold"
        >
          Order something else
        </Link>
      </div>
    </CustomerShell>
  );
}