"use client";

import { StaffMenu, useStaff } from "@/components/Access";
import { inr } from "@/lib/menu-data";
import { db } from "@/lib/venue";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  IndianRupee,
  RefreshCw,
  Search,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type PaymentRow = {
  id: string;
  orderId: string;
  shortCode: string;
  tableNumber: string;
  customerName: string;
  customerEmail: string;
  amountInr: number;
  status: string;
  method: string;
  utr: string | null;
  vpa: string | null;
  providerOrderId: string;
  providerPaymentId: string | null;
  failureCode: string | null;
  failureReason: string | null;
  createdAt: string;
  capturedAt: string | null;
};

type FilterTab = "all" | "paid" | "pending" | "failed";

export default function AdminPaymentsPage() {
  const staff = useStaff();
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<FilterTab>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await db
        .from("payments")
        .select(
          `
          id,
          order_id,
          amount,
          status,
          payment_method,
          utr,
          vpa,
          provider_order_id,
          provider_payment_id,
          failure_code,
          failure_reason,
          metadata,
          created_at,
          captured_at,
          orders (
            id,
            short_code,
            table_number,
            grand_total,
            customer_profiles ( name, email )
          )
        `,
        )
        .eq("restaurant_id", staff.r)
        .order("created_at", { ascending: false })
        .limit(200);

      if (error || !data) {
        setRows([]);
        return;
      }

      const mapped: PaymentRow[] = (data as any[]).map((p) => {
        const order = p.orders || {};
        const cust = order.customer_profiles || {};
        const meta = p.metadata || {};
        const paise = Number(p.amount || 0);
        const amountInr =
          order.grand_total !== undefined && order.grand_total !== null
            ? Number(order.grand_total)
            : Math.round(paise) / 100;

        return {
          id: p.id,
          orderId: p.order_id,
          shortCode: (order.short_code || p.order_id?.slice(0, 8) || "").toUpperCase(),
          tableNumber: order.table_number || "—",
          customerName: cust.name || "Guest",
          customerEmail: cust.email || meta.email || "—",
          amountInr,
          status: p.status || "created",
          method: p.payment_method || meta.method || "upi",
          utr: p.utr || meta.utr || meta.acquirer_data?.rrn || null,
          vpa: p.vpa || meta.vpa || null,
          providerOrderId: p.provider_order_id || "—",
          providerPaymentId: p.provider_payment_id || null,
          failureCode: p.failure_code || null,
          failureReason: p.failure_reason || null,
          createdAt: p.created_at,
          capturedAt: p.captured_at || null,
        };
      });

      setRows(mapped);
    } finally {
      setLoading(false);
    }
  }, [staff.r]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const stats = useMemo(() => {
    const paid = rows.filter((r) => r.status === "paid");
    const pending = rows.filter((r) => r.status === "created" || r.status === "pending" || r.status === "authorized");
    const failed = rows.filter((r) => r.status === "failed");
    const collected = paid.reduce((sum, r) => sum + r.amountInr, 0);
    return {
      collected,
      paidCount: paid.length,
      pendingCount: pending.length,
      failedCount: failed.length,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (tab === "paid" && r.status !== "paid") return false;
      if (tab === "pending" && !["created", "pending", "authorized"].includes(r.status)) return false;
      if (tab === "failed" && r.status !== "failed") return false;
      if (!q) return true;
      return (
        r.shortCode.toLowerCase().includes(q) ||
        (r.utr || "").toLowerCase().includes(q) ||
        (r.vpa || "").toLowerCase().includes(q) ||
        (r.providerPaymentId || "").toLowerCase().includes(q) ||
        r.providerOrderId.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerEmail.toLowerCase().includes(q)
      );
    });
  }, [rows, tab, query]);

  const copyText = (key: string, value: string, label: string) => {
    navigator.clipboard.writeText(value).then(() => {
      setCopiedId(key);
      toast.success(`Copied ${label}`);
      setTimeout(() => setCopiedId(null), 1800);
    });
  };

  const syncWithRazorpay = async (orderId: string) => {
    setSyncingOrderId(orderId);
    try {
      const {
        data: { session },
      } = await db.auth.getSession();
      const res = await fetch("/api/razorpay/sync-order", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + session?.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: orderId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.error || "Could not sync with Razorpay.");
        return;
      }
      if (data.paid) {
        toast.success("Payment confirmed and captured!", {
          description: data.utr ? `UTR: ${data.utr}` : undefined,
        });
      } else {
        toast.info(
          data.status === "failed"
            ? data.reason || "Razorpay reports payment failed."
            : "Payment is still pending on Razorpay.",
        );
      }
      await loadPayments();
    } finally {
      setSyncingOrderId(null);
    }
  };

  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              aria-label="Back to Admin"
              className="press grid size-10 place-items-center rounded-full border border-border bg-card hover:bg-surface"
            >
              <ArrowLeft className="size-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Payments &amp; UTR</h1>
              <p className="text-sm text-muted-foreground">
                {staff.name} · Razorpay UPI transactions, UTR/RRN &amp; VPA records
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StaffMenu />
            <button
              type="button"
              onClick={loadPayments}
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-primary/50"
            >
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>
        </header>

        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="surface-card p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <IndianRupee className="size-4 text-primary" /> Collected
            </p>
            <p className="mt-1 text-2xl font-bold">{inr(stats.collected)}</p>
          </div>
          <div className="surface-card p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <CheckCircle2 className="size-4 text-emerald-600" /> Paid
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">{stats.paidCount}</p>
          </div>
          <div className="surface-card p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Clock className="size-4 text-amber-600" /> Pending
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-600">{stats.pendingCount}</p>
          </div>
          <div className="surface-card p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <AlertCircle className="size-4 text-destructive" /> Failed
            </p>
            <p className="mt-1 text-2xl font-bold text-destructive">{stats.failedCount}</p>
          </div>
        </section>

        <section className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 sm:w-96">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search UTR, VPA, Order #, pay_id, email..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(["all", "paid", "pending", "failed"] as FilterTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`press rounded-full px-4 py-2 text-xs font-semibold capitalize transition-colors ${
                  tab === t
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-6 space-y-3">
          {loading ? (
            <div className="surface-card p-8 text-center text-sm text-muted-foreground">
              Loading payment records...
            </div>
          ) : filtered.length === 0 ? (
            <div className="surface-card p-8 text-center">
              <CreditCard className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-semibold">No matching payment records</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Completed, pending, and failed Razorpay transactions will appear here.
              </p>
            </div>
          ) : (
            filtered.map((r) => (
              <div key={r.id} className="surface-card p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">Order #{r.shortCode}</span>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold">
                        Table {r.tableNumber}
                      </span>
                      <StatusBadge status={r.status} />
                      <span className="rounded-full border border-border px-2.5 py-0.5 text-[11px] font-semibold uppercase">
                        {r.method}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {r.customerName} · {r.customerEmail}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {new Date(r.capturedAt || r.createdAt).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                    <span className="text-xl font-bold">{inr(r.amountInr)}</span>
                    {r.status !== "paid" && (
                      <button
                        type="button"
                        disabled={syncingOrderId === r.orderId}
                        onClick={() => syncWithRazorpay(r.orderId)}
                        className="press inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold hover:border-primary/50 disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`size-3.5 ${syncingOrderId === r.orderId ? "animate-spin" : ""}`}
                        />
                        {syncingOrderId === r.orderId ? "Checking..." : "Sync with Razorpay"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <DetailCell
                    label="UTR / RRN"
                    value={r.utr || "—"}
                    copyable={Boolean(r.utr)}
                    copied={copiedId === `${r.id}:utr`}
                    onCopy={() => r.utr && copyText(`${r.id}:utr`, r.utr, "UTR")}
                  />
                  <DetailCell
                    label="UPI VPA"
                    value={r.vpa || "—"}
                    copyable={Boolean(r.vpa)}
                    copied={copiedId === `${r.id}:vpa`}
                    onCopy={() => r.vpa && copyText(`${r.id}:vpa`, r.vpa, "VPA")}
                  />
                  <DetailCell
                    label="Razorpay Payment ID"
                    value={r.providerPaymentId || "—"}
                    copyable={Boolean(r.providerPaymentId)}
                    copied={copiedId === `${r.id}:pay`}
                    onCopy={() =>
                      r.providerPaymentId &&
                      copyText(`${r.id}:pay`, r.providerPaymentId, "Payment ID")
                    }
                  />
                  <DetailCell
                    label="Razorpay Order ID"
                    value={r.providerOrderId}
                    copyable={r.providerOrderId !== "—"}
                    copied={copiedId === `${r.id}:ord`}
                    onCopy={() => copyText(`${r.id}:ord`, r.providerOrderId, "Order ID")}
                  />
                </div>

                {(r.failureCode || r.failureReason) && r.status !== "paid" && (
                  <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {r.failureCode ? `[${r.failureCode}] ` : ""}
                    {r.failureReason || "Payment failed"}
                  </p>
                )}
              </div>
            ))
          )}
        </section>
      </div>
    </main>
  );
}

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (s === "paid") {
    return (
      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
        Paid
      </span>
    );
  }
  if (s === "failed") {
    return (
      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-red-700">
        Failed
      </span>
    );
  }
  return (
    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
      {status}
    </span>
  );
}

function DetailCell({
  label,
  value,
  copyable,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copyable?: boolean;
  copied?: boolean;
  onCopy?: () => void;
}) {
  return (
    <div className="rounded-xl bg-surface px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <span className="truncate font-mono text-xs font-semibold">{value}</span>
        {copyable && onCopy && (
          <button
            type="button"
            onClick={onCopy}
            className="shrink-0 text-muted-foreground hover:text-primary"
            aria-label={`Copy ${label}`}
          >
            {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}
