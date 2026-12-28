"use client";

import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  Clock3,
  ReceiptText,
  CircleAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { CustomerShell } from "@/components/food/CustomerShell";
import { useAuth } from "@/lib/auth-store";
import { inr } from "@/lib/menu-data";
import {
  fetchCustomerOrders,
  type CustomerOrderHistoryItem,
} from "@/lib/services/orders";

export default function OrderHistoryPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<CustomerOrderHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, refresh] = useState(0);
  const uid = user?.id;
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    setLoading(true);
    setOrders([]);
    async function reload() {
      try {
        const rows = await fetchCustomerOrders(uid, true);
        if (!active) return;
        setOrders(rows);
        setError(false);
        if (
          rows.some(
            (row) =>
              row.paymentStatus === "pending" &&
              row.paymentMethod !== "counter",
          )
        )
          timer = setTimeout(reload, 30000);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void reload();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [uid, revision]);

  const groups = new Map<string, CustomerOrderHistoryItem[]>();
  for (const order of orders) {
    const date = order.historyDay || order.createdAt;
    const rows = groups.get(date) || [];
    rows.push(order);
    groups.set(date, rows);
  }
  return (
    <CustomerShell>
      <main className="mx-auto max-w-2xl px-4 pb-28 pt-8">
        <header className="mb-7 flex items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-[#510030]">
            Order history
          </h1>
          <ReceiptText
            aria-hidden
            className="size-12 rotate-6 rounded-xl bg-[#ffeba4] p-2 text-[#510030]"
          />
        </header>
        {loading ? (
          <p role="status">Loading orders…</p>
        ) : error ? (
          <div role="alert">
            Couldn’t load orders.{" "}
            <button
              className="min-h-12 font-bold underline"
              onClick={() => refresh((n) => n + 1)}
            >
              Try again
            </button>
          </div>
        ) : !orders.length ? (
          <div className="surface-card p-8 text-center">
            <h2 className="text-lg font-semibold">No orders yet</h2>
            <p className="mt-2 text-sm">
              Scan a table QR to place your first dine-in order.
            </p>
            <Link
              href="/menu"
              className="mt-6 inline-flex rounded-full bg-[#510030] px-6 py-3 text-white"
            >
              Browse menu
            </Link>
          </div>
        ) : (
          Array.from(groups, ([day, rows]) => (
            <section key={day} className="mb-7">
              <h2 className="mb-3 flex items-center gap-3 font-bold text-[#77364b]">
                {day}
                <span className="h-px flex-1 bg-[#dfd3ca]" />
              </h2>
              <div className="divide-y divide-[#ede3dc] overflow-hidden rounded-2xl border border-[#ede3dc] bg-white text-[#270e22]">
                {rows.map((o) => {
                  const paid = o.paymentStatus === "paid",
                    failed = o.paymentStatus === "failed";
                  const Icon = failed
                    ? CircleAlert
                    : paid && o.kitchenStage === "served"
                      ? CheckCircle2
                      : Clock3;
                  return (
                    <Link
                      key={o.rawId}
                      href={"/orders/" + o.rawId}
                      className="flex items-center gap-3 p-4 hover:bg-[#fffaf4] focus-visible:outline-offset-[-3px]"
                    >
                      {o.photoUrl && /^https:\/\//i.test(o.photoUrl) && (
                        <img
                          src={o.photoUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="size-14 shrink-0 rounded-xl object-cover sm:size-16"
                          onError={(event) => {
                            event.currentTarget.hidden = true;
                          }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="line-clamp-2 break-words font-bold">
                          {o.itemsSummary}
                        </div>
                        <div className="my-1 text-xs text-[#66525d]">
                          {o.id} · Table {o.tableNumber} · {o.historyTime}
                        </div>
                        <span
                          className={
                            "flex items-center gap-1.5 text-sm font-semibold capitalize " +
                            (failed
                              ? "text-red-800"
                              : paid
                                ? "text-emerald-800"
                                : "text-amber-900")
                          }
                        >
                          <Icon aria-hidden className="size-4" />
                          {paid
                            ? o.kitchenStage + " · Paid"
                            : failed
                              ? "Payment failed"
                              : o.paymentMethod === "counter"
                                ? "Pay at counter"
                                : "Payment " + o.paymentStatus}
                        </span>
                      </div>
                      <strong>{inr(o.grandTotal)}</strong>
                      <ChevronRight
                        aria-hidden
                        className="size-4 shrink-0 text-[#510030]"
                      />
                    </Link>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </main>
    </CustomerShell>
  );
}
