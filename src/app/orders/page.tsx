"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import { CustomerShell } from "@/components/food/CustomerShell";
import { useAuth } from "@/lib/auth-store";
import { inr } from "@/lib/menu-data";
import { fetchCustomerOrders, type CustomerOrderHistoryItem } from "@/lib/services/orders";

export default function OrderHistoryPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<CustomerOrderHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCustomerOrders(user?.id).then((data) => {
      setOrders(data);
      setLoading(false);
    });
  }, [user]);

  return (
    <CustomerShell>
      <header className="rounded-b-[2.5rem] bg-surface-warm px-4 pb-6 pt-8">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-2xl font-bold">Order history</h1>
          <p className="mt-1 text-xs text-muted-foreground">Past dine-in orders, receipts and review status</p>
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        {loading ? (
          <div className="py-12 text-center text-sm text-muted-foreground">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="surface-card p-8 text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-surface-warm text-2xl">🧾</div>
            <h2 className="mt-4 text-lg font-semibold">No past orders yet</h2>
            <p className="mt-1 text-xs text-muted-foreground">Scan a table QR to place your first dine-in order.</p>
            <Link
              href="/menu"
              className="press mt-6 inline-flex rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground"
            >
              Browse menu
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <Link
                key={order.rawId}
                href={`/orders/${order.rawId}`}
                className="surface-card press flex items-center justify-between p-4 transition-colors hover:bg-surface-warm/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{order.id}</span>
                    <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground capitalize">
                      Table {order.tableNumber} ·{" "}
                      {order.paymentStatus === "paid" ? order.kitchenStage : "awaiting payment"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{order.itemsSummary}</p>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">{order.createdAt}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="block text-sm font-bold">{inr(order.grandTotal)}</span>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                      {order.paymentStatus}
                    </span>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CustomerShell>
  );
}

