import { createFileRoute, Link } from "@tanstack/react-router";
import { ChefHat, LayoutGrid, QrCode, Radio, ShieldCheck, Smartphone, Star, Wallet } from "lucide-react";

import heroImage from "@/assets/hero-restaurant.jpg";
import { FoodCard } from "@/components/food/FoodCard";
import { inr, menuItems, reviews } from "@/lib/menu-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Saffron OS — QR Scan & Order Platform for Restaurants" },
      {
        name: "description",
        content:
          "Guests scan the table QR, order in seconds and track the kitchen live. Full dashboard, KDS and table management included.",
      },
      { property: "og:title", content: "Saffron OS — QR Scan & Order Platform for Restaurants" },
      {
        property: "og:description",
        content: "Contactless dine-in ordering, live kitchen tracking and a restaurant dashboard that runs service.",
      },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: QrCode, title: "Scan to order", text: "One QR per table. No app, no login, no waiting for a waiter." },
  { icon: Radio, title: "Live order tracking", text: "Received, cooking, ready, served — guests always know what's next." },
  { icon: ChefHat, title: "Kitchen display", text: "Big, readable tickets with one-tap status for a busy pass." },
  { icon: LayoutGrid, title: "Table management", text: "Floor plan with occupied, reserved and cleaning states." },
  { icon: Wallet, title: "UPI & cards", text: "Razorpay checkout, or let guests settle at the counter." },
  { icon: ShieldCheck, title: "Built for scale", text: "Multi-outlet ready with analytics, coupons and loyalty." },
];

const plans = [
  { name: "Starter", price: 0, note: "1 table QR, full menu, pay at counter.", cta: "Start free" },
  { name: "Growth", price: 2499, note: "Unlimited tables, KDS, online payments, analytics.", cta: "Most popular", featured: true },
  { name: "Chain", price: 6999, note: "Multi-outlet, staff roles, loyalty and reports.", cta: "Talk to us" },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="glass-panel sticky top-0 z-50 border-b">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-bold">
            Saffron<span className="text-primary">OS</span>
          </Link>
          <div className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#menu" className="hover:text-foreground">Menu</a>
            <a href="#pricing" className="hover:text-foreground">Pricing</a>
            <Link to="/admin" className="hover:text-foreground">Dashboard</Link>
          </div>
          <Link
            to="/scan"
            className="press rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            Try a table
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-2 lg:py-20">
        <div className="animate-[var(--animate-fade-up)]">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface-warm px-4 py-2 text-xs font-semibold text-primary">
            <Smartphone className="size-3.5" /> No app install · works on any phone
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-[1.08] sm:text-5xl lg:text-6xl">
            Scan the table.
            <br />
            Order in <span className="text-primary">30 seconds.</span>
          </h1>
          <p className="mt-5 max-w-md text-base text-muted-foreground">
            Saffron OS turns every table into a checkout. Guests browse a beautiful menu, pay by UPI and watch their
            food move through the kitchen — while your team runs service from one dashboard.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/scan"
              className="press rounded-full bg-primary px-7 py-4 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-lift)]"
            >
              See the guest flow
            </Link>
            <Link
              to="/admin"
              className="press rounded-full border border-border bg-card px-7 py-4 text-sm font-semibold"
            >
              Open the dashboard
            </Link>
          </div>
          <div className="mt-8 flex items-center gap-6 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Star className="size-4 fill-accent text-accent" /> 4.9 · 600+ restaurants
            </span>
            <span>18% higher average ticket</span>
          </div>
        </div>

        <div className="relative">
          <img
            src={heroImage}
            alt="Bright modern restaurant interior with fresh plated food on a marble table"
            width={1400}
            height={1000}
            className="w-full rounded-[2.5rem] object-cover shadow-[var(--shadow-lift)]"
          />
          <div className="surface-card absolute -bottom-6 left-4 flex items-center gap-3 p-4 sm:left-8">
            <span className="grid size-12 place-items-center rounded-2xl gradient-warm text-primary-foreground">
              <QrCode className="size-6" />
            </span>
            <div>
              <p className="text-sm font-semibold">Table T-14 scanned</p>
              <p className="text-xs text-muted-foreground">Menu opened · 0 downloads</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="bg-surface py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-3xl font-bold">Everything a dine-in service needs</h2>
          <p className="mt-2 max-w-xl text-muted-foreground">
            From the QR sticker on the table to the ticket on the pass — one connected system.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="surface-card p-6 transition-transform duration-300 hover:-translate-y-1">
                <span className="grid size-11 place-items-center rounded-2xl bg-surface-warm text-primary">
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="menu" className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-3xl font-bold">A menu guests actually enjoy</h2>
            <p className="mt-2 text-muted-foreground">Photography-first cards with ratings, prep time and badges.</p>
          </div>
          <Link to="/menu" className="text-sm font-semibold text-primary underline">
            Browse full menu
          </Link>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {menuItems.slice(0, 3).map((m) => (
            <FoodCard key={m.id} item={m} />
          ))}
        </div>
      </section>

      <section className="bg-surface-warm py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-3xl font-bold">Loved by tables and teams</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {reviews.map((r) => (
              <figure key={r.name} className="surface-card p-6">
                <div className="flex gap-0.5">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} className="size-4 fill-accent text-accent" />
                  ))}
                </div>
                <blockquote className="mt-3 text-sm text-muted-foreground">“{r.text}”</blockquote>
                <figcaption className="mt-4 text-sm font-semibold">
                  {r.name} <span className="font-normal text-muted-foreground">· {r.when}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-bold">Simple pricing per outlet</h2>
        <p className="mt-2 text-muted-foreground">No setup fee. Cancel anytime.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <div
              key={p.name}
              className={`surface-card p-6 ${p.featured ? "border-primary ring-2 ring-primary/20" : ""}`}
            >
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="mt-3 text-3xl font-bold">
                {p.price === 0 ? "Free" : inr(p.price)}
                {p.price > 0 && <span className="text-sm font-normal text-muted-foreground">/month</span>}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">{p.note}</p>
              <Link
                to="/scan"
                className={`press mt-6 flex justify-center rounded-full py-3 text-sm font-semibold ${
                  p.featured
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-foreground"
                }`}
              >
                {p.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="surface-card grid gap-6 p-8 md:grid-cols-2 md:p-12">
          <div>
            <h2 className="text-3xl font-bold">Bring it to your restaurant</h2>
            <p className="mt-2 text-muted-foreground">
              Tell us your outlet size and we'll ship printed table QR kits within a week.
            </p>
          </div>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
            }}
          >
            <input
              required
              placeholder="Restaurant name"
              className="rounded-2xl border border-border bg-card px-4 py-3 text-sm outline-none"
            />
            <input
              required
              type="email"
              placeholder="Work email"
              className="rounded-2xl border border-border bg-card px-4 py-3 text-sm outline-none"
            />
            <button className="press rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground">
              Request a demo
            </button>
          </form>
        </div>
      </section>

      <footer className="border-t border-border bg-surface py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">
            Saffron<span className="text-primary">OS</span>
          </p>
          <div className="flex flex-wrap gap-5">
            <Link to="/menu">Menu</Link>
            <Link to="/track">Order tracking</Link>
            <Link to="/admin">Dashboard</Link>
            <Link to="/kds">Kitchen</Link>
          </div>
          <p>© {new Date().getFullYear()} Saffron OS</p>
        </div>
      </footer>
    </div>
  );
}
