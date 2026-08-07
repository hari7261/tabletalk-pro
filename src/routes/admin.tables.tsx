import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, QrCode, Users } from "lucide-react";

import { tables, type TableStatus } from "@/lib/menu-data";

export const Route = createFileRoute("/admin/tables")({
  head: () => ({
    meta: [
      { title: "Table management — Saffron OS" },
      { name: "description", content: "Floor layout with occupied, available, reserved and cleaning tables plus QR codes." },
      { property: "og:title", content: "Table management — Saffron OS" },
      { property: "og:description", content: "Live floor plan and per-table QR codes for dine-in ordering." },
    ],
  }),
  component: TablesPage,
});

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

function TablesPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-3">
          <Link to="/admin" aria-label="Back" className="press grid size-10 place-items-center rounded-full bg-card">
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Floor & tables</h1>
            <p className="text-sm text-muted-foreground">12 tables · 48 covers</p>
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
          {tables.map((t) => (
            <article key={t.id} className={`rounded-3xl border-2 p-5 shadow-[var(--shadow-soft)] ${styles[t.status]}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">{t.id}</h2>
                <span className={`size-2.5 rounded-full ${dot[t.status]}`} />
              </div>
              <p className="mt-1 text-xs capitalize text-muted-foreground">{t.status}</p>
              <p className="mt-3 inline-flex items-center gap-1.5 text-sm">
                <Users className="size-4 text-muted-foreground" /> {t.seats} seats
              </p>
              {t.guest && <p className="mt-1 text-xs text-muted-foreground">{t.guest}</p>}
              <Link
                to="/scan"
                className="press mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-border bg-card py-2.5 text-xs font-semibold"
              >
                <QrCode className="size-4" /> View QR
              </Link>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}