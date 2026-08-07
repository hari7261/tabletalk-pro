import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Building2, CreditCard, Landmark, Smartphone, Wallet, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { CustomerShell } from "@/components/food/CustomerShell";
import { useCart } from "@/lib/cart-store";
import { inr, restaurant } from "@/lib/menu-data";

const searchSchema = z.object({ mode: z.enum(["online", "counter"]).default("online") });

export const Route = createFileRoute("/checkout")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Checkout — Saffron & Co." },
      { name: "description", content: "Pay securely by UPI, card, net banking or wallet, or settle at the counter." },
      { property: "og:title", content: "Checkout — Saffron & Co." },
      { property: "og:description", content: "Secure Razorpay checkout for your table order." },
    ],
  }),
  component: CheckoutPage,
});

const methods = [
  { id: "upi", label: "UPI", hint: "GPay, PhonePe, Paytm", icon: Smartphone },
  { id: "card", label: "Card", hint: "Visa, Mastercard, RuPay", icon: CreditCard },
  { id: "netbanking", label: "Net Banking", hint: "All major banks", icon: Landmark },
  { id: "wallet", label: "Wallets", hint: "Paytm, Amazon Pay", icon: Wallet },
];

function CheckoutPage() {
  const { mode } = Route.useSearch();
  const { total, count, clear } = useCart();
  const navigate = useNavigate();
  const [method, setMethod] = useState("upi");
  const [busy, setBusy] = useState(false);

  const pay = () => {
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      clear();
      toast.success(mode === "online" ? "Payment successful" : "Order sent to kitchen", {
        description: `Table ${restaurant.table} · ${inr(total)}`,
      });
      navigate({ to: "/track" });
    }, 1400);
  };

  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 pb-8 pt-8">
        <h1 className="text-2xl font-bold">{mode === "online" ? "Payment" : "Pay at counter"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {count} item{count === 1 ? "" : "s"} · Table {restaurant.table}
        </p>

        <div className="surface-card mt-6 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Amount payable</span>
            <span className="text-2xl font-bold">{inr(total)}</span>
          </div>
        </div>

        {mode === "online" ? (
          <>
            <h2 className="mt-7 text-lg font-semibold">Choose a payment method</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {methods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`press flex items-center gap-3 rounded-3xl border p-4 text-left transition-colors ${
                    method === m.id ? "border-primary bg-surface-warm" : "border-border bg-card"
                  }`}
                >
                  <span className="grid size-10 place-items-center rounded-2xl bg-surface">
                    <m.icon className="size-5 text-primary" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{m.label}</span>
                    <span className="block text-xs text-muted-foreground">{m.hint}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-success" /> Secured by Razorpay · demo mode, no real charge
            </p>
          </>
        ) : (
          <div className="surface-card mt-6 flex gap-3 p-5">
            <Building2 className="size-5 shrink-0 text-primary" />
            <p className="text-sm text-muted-foreground">
              Your order goes straight to the kitchen. Settle the bill at the counter when you're done — your table
              number is attached automatically.
            </p>
          </div>
        )}

        <button
          type="button"
          disabled={busy || count === 0}
          onClick={pay}
          className="press mt-8 w-full rounded-full bg-primary py-4 text-base font-semibold text-primary-foreground shadow-[var(--shadow-lift)] disabled:opacity-60"
        >
          {busy ? "Processing…" : mode === "online" ? `Pay ${inr(total)}` : "Place order"}
        </button>
      </div>
    </CustomerShell>
  );
}