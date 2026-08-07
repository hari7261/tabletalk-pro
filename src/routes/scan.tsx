import { createFileRoute, Link } from "@tanstack/react-router";
import { QrCode, MapPin, Star, Users } from "lucide-react";

import { restaurant } from "@/lib/menu-data";

export const Route = createFileRoute("/scan")({
  head: () => ({
    meta: [
      { title: "Table T-14 — Saffron & Co." },
      { name: "description", content: "You're seated at table T-14. Open the menu and order instantly." },
      { property: "og:title", content: "Table T-14 — Saffron & Co." },
      { property: "og:description", content: "Scan complete. Browse the menu and order from your table." },
    ],
  }),
  component: ScanPage,
});

function ScanPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 py-16">
      <div className="pointer-events-none absolute -top-32 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-surface-warm blur-3xl" />
      <div className="surface-card relative w-full max-w-md p-8 text-center animate-[var(--animate-fade-up)]">
        <div className="mx-auto grid size-20 place-items-center rounded-3xl gradient-warm text-primary-foreground shadow-[var(--shadow-lift)]">
          <QrCode className="size-9" />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Scan successful
        </p>
        <h1 className="mt-2 text-3xl font-bold">{restaurant.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{restaurant.tagline}</p>

        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <MapPin className="size-4" />
          {restaurant.address}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <Stat icon={<Star className="size-4 fill-accent text-accent" />} label="Rating" value={`${restaurant.rating}`} />
          <Stat icon={<Users className="size-4 text-info" />} label="Table" value={restaurant.table} />
          <Stat icon={<QrCode className="size-4 text-success" />} label="Seats" value="4" />
        </div>

        <Link
          to="/menu"
          className="press mt-8 flex w-full items-center justify-center rounded-full bg-primary py-4 text-base font-semibold text-primary-foreground shadow-[var(--shadow-lift)]"
        >
          Open menu
        </Link>
        <p className="mt-3 text-xs text-muted-foreground">No app download. No waiting. Just order.</p>
      </div>
    </main>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface p-3">
      <div className="flex justify-center">{icon}</div>
      <p className="mt-1.5 text-sm font-semibold">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}