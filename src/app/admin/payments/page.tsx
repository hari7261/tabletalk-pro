"use client";

import { useStaff } from "@/components/Access";
import { AdminNavbar } from "@/components/AdminNavbar";
import { TableRowsSkeleton } from "@/components/ui/PageLoader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { inr } from "@/lib/menu-data";
import { db } from "@/lib/venue";
import {
  AlertCircle,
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
      totalCount: rows.length,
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
            ? "Razorpay reports this attempt failed."
            : "Payment is still pending on Razorpay.",
        );
      }
      await loadPayments();
    } finally {
      setSyncingOrderId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminNavbar
        title="Payments & UTR"
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadPayments}
            className="h-8 gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        }
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payments &amp; UTR</h1>
          <p className="text-sm text-muted-foreground">
            Razorpay UPI transactions, ordered items, UTR/RRN &amp; VPA records
          </p>
        </div>

        {/* KPI Summary Cards */}
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription className="text-xs font-medium">Collected</CardDescription>
              <IndianRupee className="size-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">{inr(stats.collected)}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription className="text-xs font-medium">Paid</CardDescription>
              <CheckCircle2 className="size-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-emerald-600">
                {stats.paidCount}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription className="text-xs font-medium">Pending</CardDescription>
              <Clock className="size-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-amber-600">
                {stats.pendingCount}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription className="text-xs font-medium">Failed</CardDescription>
              <AlertCircle className="size-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-destructive">
                {stats.failedCount}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Transactions Card */}
        <Card>
          <CardHeader className="gap-4 border-b border-border/60 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Transactions</CardTitle>
              <CardDescription>
                Showing {filtered.length} of {stats.totalCount} payment records
              </CardDescription>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search UTR, VPA, item, order #..."
                  className="pl-9"
                />
              </div>

              <Tabs value={tab} onValueChange={(v) => setTab(v as FilterTab)}>
                <TabsList>
                  <TabsTrigger value="all">All ({stats.totalCount})</TabsTrigger>
                  <TabsTrigger value="paid">Paid ({stats.paidCount})</TabsTrigger>
                  <TabsTrigger value="pending">Pending ({stats.pendingCount})</TabsTrigger>
                  <TabsTrigger value="failed">Failed ({stats.failedCount})</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <div className="p-4">
                <TableRowsSkeleton rows={6} />
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <CreditCard className="size-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-semibold">No matching payment records</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Completed, pending, and failed Razorpay transactions will appear here.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>Order &amp; Items</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>UTR / RRN</TableHead>
                    <TableHead>UPI VPA</TableHead>
                    <TableHead>Razorpay IDs</TableHead>
                    <TableHead>Paid / Created</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="align-top">
                        <div className="font-semibold text-foreground">
                          #{r.shortCode}{" "}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            · Table {r.tableNumber}
                          </span>
                        </div>
                        <div className="mt-1 max-w-[210px] text-xs text-muted-foreground">
                          {r.itemsSummary}
                        </div>
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="font-medium text-foreground">{r.customerName}</div>
                        <div className="max-w-[180px] truncate text-xs text-muted-foreground">
                          {r.customerEmail}
                        </div>
                      </TableCell>
                      <TableCell className="align-top font-semibold tabular-nums">
                        {inr(r.amountInr)}
                      </TableCell>
                      <TableCell className="align-top">
                        <StatusBadge status={r.status} />
                      </TableCell>
                      <TableCell className="align-top">
                        <CopyableCode
                          value={r.utr}
                          copied={copiedId === `${r.id}:utr`}
                          onCopy={() => r.utr && copyText(`${r.id}:utr`, r.utr, "UTR")}
                        />
                      </TableCell>
                      <TableCell className="align-top">
                        <CopyableCode
                          value={r.vpa}
                          copied={copiedId === `${r.id}:vpa`}
                          onCopy={() => r.vpa && copyText(`${r.id}:vpa`, r.vpa, "VPA")}
                        />
                      </TableCell>
                      <TableCell className="align-top">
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
                      </TableCell>
                      <TableCell className="align-top text-xs text-muted-foreground">
                        <div className="font-medium text-foreground">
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
                      </TableCell>
                      <TableCell className="align-top text-right">
                        {r.status !== "paid" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={syncingOrderId === r.orderId}
                            onClick={() => syncWithRazorpay(r.orderId)}
                            className="h-8 gap-1.5 text-xs"
                          >
                            <RefreshCw
                              className={`size-3.5 ${
                                syncingOrderId === r.orderId ? "animate-spin" : ""
                              }`}
                            />
                            {syncingOrderId === r.orderId ? "Syncing…" : "Sync"}
                          </Button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                            <CheckCircle2 className="size-3.5" /> Settled
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (s === "paid") {
    return (
      <Badge
        variant="outline"
        className="border-emerald-200 bg-emerald-50 font-semibold text-emerald-700"
      >
        Paid
      </Badge>
    );
  }
  if (s === "failed") {
    return (
      <Badge
        variant="outline"
        className="border-red-200 bg-red-50 font-semibold text-red-700"
      >
        Failed
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-amber-200 bg-amber-50 font-semibold capitalize text-amber-800"
    >
      {status}
    </Badge>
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
    <div className="inline-flex max-w-[175px] items-center gap-1.5 rounded-md border border-border/60 bg-muted/40 px-2 py-1">
      <span className="truncate font-mono text-xs font-medium text-foreground">{value}</span>
      <button
        type="button"
        onClick={onCopy}
        className="shrink-0 text-muted-foreground transition-colors hover:text-primary"
        aria-label={`Copy ${value}`}
      >
        {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  );
}
