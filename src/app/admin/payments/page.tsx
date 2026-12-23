"use client";

import { StaffMenu, useStaff } from "@/components/Access";
import { TableRowsSkeleton } from "@/components/ui/PageLoader";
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
  itemsSummary: string;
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
            customer_profiles ( name, email ),
            order_items ( item_title, quantity )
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
        const orderItems: any[] = Array.isArray(order.order_items) ? order.order_items : [];
        const itemsSummary = orderItems
          .map((i) => `${i.item_title} ×${i.quantity}`)
          .join(", ");
        const paise = Number(p.amount || 0);
        const amountInr =
          order.grand_total !== undefined && order.grand_total !== null
            ? Number(order.grand_total)
            : Math.round(paise) / 100;

        return {
          id: p.id,
          orderId: p.order_id,
          shortCode: (order.short_code || p.order_id?.slice(0, 8) || "").toUpperCase(),
          tableNumber: order.table_number || meta.table_number || "—",
          customerName: cust.name || meta.customer_name || "Guest",
          customerEmail: cust.email || meta.customer_email || meta.email || "—",
          itemsSummary: itemsSummary || "—",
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
    const pending = rows.filter((r) =>
      ["created", "pending", "authorized"].includes(r.status),
    );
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
      if (tab === "pending" && !["created", "pending", "authorized"].includes(r.status))
        return false;
      if (tab === "failed" && r.status !== "failed") return false;
      if (!q) return true;
      return (
        r.shortCode.toLowerCase().includes(q) ||
        r.itemsSummary.toLowerCase().includes(q) ||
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

        <section className="mt-6">
          {loading ? (
            <TableRowsSkeleton rows={6} />
          ) : filtered.length === 0 ? (
            <div className="surface-card p-8 text-center">
              <CreditCard className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-semibold">No matching payment records</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Completed, pending, and failed Razorpay transactions will appear here.
              </p>
            </div>
          ) : (
            <div className="surface-card overflow-hidden rounded-3xl">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="border-b border-border bg-surface-warm text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3.5">Order &amp; Table</th>
                      <th className="px-4 py-3.5">Customer</th>
                      <th className="px-4 py-3.5">Amount</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">UTR / RRN</th>
                      <th className="px-4 py-3.5">UPI VPA</th>
                      <th className="px-4 py-3.5">Razorpay IDs</th>
                      <th className="px-4 py-3.5">Paid / Created</th>
                      <th className="px-4 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((r) => (
                      <tr key={r.id} className="transition-colors hover:bg-surface/60">
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-bold text-foreground">#{r.shortCode}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            Table {r.tableNumber}
                          </div>
                          <div className="mt-1 max-w-[200px] text-[11px] leading-snug text-muted-foreground">
                            {r.itemsSummary}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-medium text-foreground">{r.customerName}</div>
                          <div className="mt-0.5 max-w-[180px] truncate text-xs text-muted-foreground">
                            {r.customerEmail}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top font-bold text-foreground">
                          {inr(r.amountInr)}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <StatusBadge status={r.status} />
                          <div className="mt-1 text-[10px] font-semibold uppercase text-muted-foreground">
                            {r.method}
                          </div>
                          {(r.failureCode || r.failureReason) && r.status !== "paid" && (
                            <p className="mt-1 max-w-[180px] text-[11px] text-destructive">
                              {r.failureCode ? `[${r.failureCode}] ` : ""}
                              {r.failureReason}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <CopyableCode
                            value={r.utr}
                            copied={copiedId === `${r.id}:utr`}
                            onCopy={() => r.utr && copyText(`${r.id}:utr`, r.utr, "UTR")}
                          />
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <CopyableCode
                            value={r.vpa}
                            copied={copiedId === `${r.id}:vpa`}
                            onCopy={() => r.vpa && copyText(`${r.id}:vpa`, r.vpa, "VPA")}
                          />
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <CopyableCode
                            value={r.providerPaymentId}
                            copied={copiedId === `${r.id}:pay`}
                            onCopy={() =>
                              r.providerPaymentId &&
                              copyText(`${r.id}:pay`, r.providerPaymentId, "Payment ID")
                            }
                          />
                          <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                            {r.providerOrderId}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top text-xs text-muted-foreground">
                          <div>
                            {new Date(r.capturedAt || r.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </div>
                          <div>
                            {new Date(r.capturedAt || r.createdAt).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top text-right">
                          {r.status !== "paid" ? (
                            <button
                              type="button"
                              disabled={syncingOrderId === r.orderId}
                              onClick={() => syncWithRazorpay(r.orderId)}
                              className="press inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:border-primary/50 disabled:opacity-60"
                            >
                              <RefreshCw
                                className={`size-3.5 ${
                                  syncingOrderId === r.orderId ? "animate-spin" : ""
                                }`}
                              />
                              {syncingOrderId === r.orderId ? "Syncing…" : "Sync"}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                              <CheckCircle2 className="size-3.5" /> Settled
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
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
      <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
        Paid
      </span>
    );
  }
  if (s === "failed") {
    return (
      <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-red-700">
        Failed
      </span>
    );
  }
  return (
    <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
      {status}
    </span>
  );
}

function CopyableCode({
  value,
  copied,
  onCopy,
}: {
  value: string | null;
  copied: boolean;
  onCopy: () => void;
}) {
  if (!value) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <div className="inline-flex max-w-[170px] items-center gap-1.5 rounded-lg bg-surface px-2 py-1">
      <span className="truncate font-mono text-xs font-semibold text-foreground">{value}</span>
      <button
        type="button"
        onClick={onCopy}
        className="shrink-0 text-muted-foreground hover:text-primary"
        aria-label={`Copy ${value}`}
      >
        {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  );
}
