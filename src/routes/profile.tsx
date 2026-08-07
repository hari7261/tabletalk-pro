import { createFileRoute, Link } from "@tanstack/react-router";
import { CreditCard, Gift, Heart, MapPin, Receipt, Settings, Sparkles } from "lucide-react";

import { CustomerShell } from "@/components/food/CustomerShell";
import { useCart } from "@/lib/cart-store";
import { inr, menuItems } from "@/lib/menu-data";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your profile — Saffron & Co." },
      { name: "description", content: "Past orders, favourites, saved payments and loyalty points in one place." },
      { property: "og:title", content: "Your profile — Saffron & Co." },
      { property: "og:description", content: "Orders, favourites, saved payments and loyalty rewards." },
    ],
  }),
  component: ProfilePage,
});

const pastOrders = [
  { id: "#4791", when: "Yesterday · 8:42 PM", items: "Truffle pizza, Lava cake", total: 808 },
  { id: "#4602", when: "12 Jul · 1:10 PM", items: "Dosa ×2, Filter coffee ×2", total: 676 },
  { id: "#4418", when: "28 Jun · 9:05 PM", items: "Family Feast Combo", total: 1149 },
];

function ProfilePage() {
  const { favorites } = useCart();
  const favItems = menuItems.filter((m) => favorites.includes(m.id));

  return (
    <CustomerShell>
      <header className="rounded-b-[2.5rem] bg-surface-warm px-4 pb-8 pt-10">
        <div className="mx-auto flex max-w-2xl items-center gap-4">
          <div className="grid size-16 place-items-center rounded-3xl gradient-warm text-xl font-bold text-primary-foreground">
            AR
          </div>
          <div>
            <h1 className="text-2xl font-bold">Ananya Rao</h1>
            <p className="text-sm text-muted-foreground">+91 98860 · Gold member</p>
          </div>
        </div>

        <div className="mx-auto mt-6 grid max-w-2xl grid-cols-3 gap-3">
          <Stat label="Orders" value="24" />
          <Stat label="Points" value="1,860" />
          <Stat label="Saved" value={inr(3240)} />
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-6">
        <div className="surface-card p-5">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-secondary" /> Loyalty
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">140 points to Platinum — free dessert every visit.</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface">
            <div className="h-full w-[86%] rounded-full gradient-warm" />
          </div>
          <button className="press mt-4 rounded-full bg-foreground px-5 py-2.5 text-xs font-semibold text-background">
            Redeem 500 points
          </button>
        </div>

        <div className="surface-card p-5">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
            <Receipt className="size-4 text-primary" /> Past orders
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {pastOrders.map((o) => (
              <li key={o.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium">{o.items}</p>
                  <p className="text-xs text-muted-foreground">
                    {o.id} · {o.when}
                  </p>
                </div>
                <span className="text-sm font-semibold">{inr(o.total)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="surface-card p-5">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
            <Heart className="size-4 text-primary" /> Favourites
          </h2>
          {favItems.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Nothing saved yet.{" "}
              <Link to="/menu" className="text-primary underline">
                Find a dish you love
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {favItems.map((f) => (
                <li key={f.id} className="flex items-center gap-3">
                  <img src={f.image} alt={f.name} loading="lazy" width={800} height={800} className="size-12 rounded-xl object-cover" />
                  <span className="flex-1 text-sm font-medium">{f.name}</span>
                  <span className="text-sm text-muted-foreground">{inr(f.price)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Tile icon={<MapPin className="size-4" />} label="Addresses" hint="2 saved" />
          <Tile icon={<CreditCard className="size-4" />} label="Payments" hint="UPI · Visa ••42" />
          <Tile icon={<Gift className="size-4" />} label="Offers" hint="3 available" />
        </div>

        <Link
          to="/"
          className="press flex items-center justify-center gap-2 rounded-full border border-border bg-card py-3.5 text-sm font-semibold"
        >
          <Settings className="size-4" /> Settings & sign out
        </Link>
      </div>
    </CustomerShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card p-3 text-center shadow-[var(--shadow-soft)]">
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function Tile({ icon, label, hint }: { icon: React.ReactNode; label: string; hint: string }) {
  return (
    <div className="surface-card flex items-center gap-3 p-4">
      <span className="grid size-9 place-items-center rounded-xl bg-surface text-primary">{icon}</span>
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </div>
  );
}