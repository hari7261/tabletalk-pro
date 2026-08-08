"use client";

import Link from "next/link";
import { ArrowLeft, Loader2, QrCode, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { type TableStatus } from "@/lib/menu-data";
import { fetchRestaurantTables, subscribeToTableUpdates, updateTableStatus, type RestaurantTableData } from "@/lib/services/tables";

const styles: Record<TableStatus, string> = {
  occupied: "border-primary bg-surface-warm",
  available: "border-success/40 bg-card",
  reserved: "border-info/40 bg-card",
  cleaning: "border-border bg-surface",
};

const dot: Record<TableStatus, string> = {
  occupied: "bg-primary",
  available: "bg-success",
  reserved: "bg-info",
  cleaning: "bg-muted-foreground",
};

const nextStatus: Record<TableStatus, TableStatus> = {
  available: "occupied",
  occupied: "cleaning",
  cleaning: "available",
  reserved: "occupied",
};

export default function TablesPage() {
  const [tableList, setTableList] = useState<RestaurantTableData[]>([]);
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const loadTables = useCallback(() => {
    fetchRestaurantTables().then((data) => setTableList(data));
  }, []);

  useEffect(() => {
    loadTables();
    const cleanup = subscribeToTableUpdates(loadTables);
    return cleanup;
  }, [loadTables]);

  const toggleStatus = useCallback(
    async (t: RestaurantTableData) => {
      const next = nextStatus[t.status];
      if (pendingRef.current.has(t.id)) return;

      const snapshot = tableList;
      const optimistic = (prev: RestaurantTableData[]) =>
        prev.map((item) =>
          item.id === t.id
            ? { ...item, status: next, guest: next === "occupied" ? "Walk-in" : undefined }
            : item
        );

      pendingRef.current.add(t.id);
      setPendingIds((prev) => new Set(prev).add(t.id));
      setTableList(optimistic);

      const res = await updateTableStatus(t.id, next, next === "occupied" ? "Walk-in" : undefined);

      pendingRef.current.delete(t.id);
      setPendingIds((prev) => {
        const nextSet = new Set(prev);
        nextSet.delete(t.id);
        return nextSet;
      });

      if (!res.success) {
        setTableList(snapshot);
        toast.error(`Couldn't update ${t.tableNumber}`, {
          description: res.error || "Please try again.",
        });
        loadTables();
      }
    },
    [tableList, loadTables]
  );

  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-3">
          <Link href="/admin" aria-label="Back" className="press grid size-10 place-items-center rounded-full bg-card">
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Floor & tables</h1>
            <p className="text-sm text-muted-foreground">{tableList.length} tables · Realtime synced</p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3 text-xs">
          {(Object.keys(dot) as TableStatus[]).map((s) => (
            <span key={s} className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 capitalize">
              <span className={`size-2 rounded-full ${dot[s]}`} /> {s}
            </span>
          ))}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tableList.map((t) => (
            <article key={t.id} className={`rounded-3xl border-2 p-5 shadow-[var(--shadow-soft)] ${styles[t.status]}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">{t.tableNumber}</h2>
                <button
                  type="button"
                  title="Click to update table status"
                  onClick={() => toggleStatus(t)}
                  disabled={pendingIds.has(t.id)}
                  className="press rounded-full p-1 hover:opacity-80 disabled:animate-pulse"
                >
                  {pendingIds.has(t.id) ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <span className={`block size-3 rounded-full ${dot[t.status]}`} />
                  )}
                </button>
              </div>
              <p className="mt-1 text-xs capitalize text-muted-foreground">{t.status}</p>
              <p className="mt-3 inline-flex items-center gap-1.5 text-sm">
                <Users className="size-4 text-muted-foreground" /> {t.seats} seats
              </p>
              {t.guest && <p className="mt-1 text-xs text-muted-foreground">{t.guest}</p>}
              <Link
                href={`/r/saffron-co/table/${encodeURIComponent(t.token)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="press mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-border bg-card py-2.5 text-xs font-semibold"
              >
                <QrCode className="size-4" /> Open QR link
              </Link>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
