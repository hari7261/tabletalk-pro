"use client";

import { AlertTriangle, ArrowRight, QrCode, Search, ShieldCheck, Star, UtensilsCrossed } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { fetchRestaurantInfo, type RestaurantInfo } from "@/lib/services/restaurant";
import { fetchRestaurantTables, validateTableNumberOrToken, type RestaurantTableData } from "@/lib/services/tables";
import { supabase } from "@/lib/supabase";
import { selectVenue } from "@/lib/venue";

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

export function TablePortal({ slug }: { slug?: string }) {
  const [tableInput, setTableInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(slug));
  const [notFound, setNotFound] = useState(false);
  const [mode, setMode] = useState<"entry" | "qr">("entry");
  const [activeTables, setActiveTables] = useState<RestaurantTableData[]>([]);
  const [restaurant, setRestaurant] = useState<RestaurantInfo>({
    name: "Restaurant",
    tagline: "",
    address: "",
    table: "",
    rating: 0,
    reviews: 0,
  });

  useEffect(() => {
    let active = true;

    async function load() {
      if (slug) {
        const normalized = slug.trim().toLowerCase();
        setLoading(true);
        setNotFound(false);

        if (!SLUG_PATTERN.test(normalized)) {
          sessionStorage.removeItem("tt-venue");
          sessionStorage.removeItem("active_table_number");
          if (active) {
            setNotFound(true);
            setLoading(false);
          }
          return;
        }

        const { data, error } = await (supabase.from("restaurants") as any)
          .select("*")
          .eq("slug", normalized)
          .eq("is_active", true)
          .maybeSingle();

        if (!active) return;

        if (error || !data) {
          sessionStorage.removeItem("tt-venue");
          sessionStorage.removeItem("active_table_number");
          setNotFound(true);
          setLoading(false);
          return;
        }

        const prevVenue = sessionStorage.getItem("tt-venue");
        const preservedTable =
          prevVenue === data.id ? sessionStorage.getItem("active_table_number") || "" : "";
        selectVenue(data.id, preservedTable);

        setRestaurant({
          id: data.id,
          slug: data.slug,
          name: data.name,
          tagline: data.tagline || "",
          address: data.address || "",
          table: preservedTable,
          rating: Number(data.rating || 4.8),
          reviews: data.reviews_count || 0,
        });

        const tables = await fetchRestaurantTables(true);
        if (!active) return;
        setActiveTables(tables);
        setLoading(false);
        return;
      }

      const [info, tables] = await Promise.all([
        fetchRestaurantInfo(),
        fetchRestaurantTables(true),
      ]);
      if (!active) return;
      setRestaurant(info);
      setActiveTables(tables);
    }

    load().catch(() => {
      if (active) {
        if (slug) {
          sessionStorage.removeItem("tt-venue");
          sessionStorage.removeItem("active_table_number");
          setNotFound(true);
        }
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [slug]);

  const openMenu = (tableNum = "") => {
    if (tableNum) {
      sessionStorage.setItem("active_table_number", tableNum);
      toast.success(`Seated at ${tableNum}`, { description: "Opening menu..." });
      window.location.assign(`/menu?table=${encodeURIComponent(tableNum)}`);
      return;
    }
    window.location.assign("/menu");
  };

  const handleTableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableInput.trim()) {
      toast.error("Please enter your table number.");
      return;
    }

    setBusy(true);
    const res = await validateTableNumberOrToken(tableInput);
    setBusy(false);

    if (!res.valid || !res.tableNumber) {
      toast.error("Invalid Table", { description: res.error || "Table not found in database." });
      return;
    }

    openMenu(res.tableNumber);
  };

  if (loading) {
    return (
      <main className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
        <div className="surface-card w-full max-w-md rounded-3xl p-8 text-center shadow-[var(--shadow-lift)]">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl gradient-warm text-primary-foreground shadow-[var(--shadow-soft)]">
            <UtensilsCrossed className="size-8 animate-pulse" />
          </div>
          <h1 className="mt-5 text-xl font-bold">Opening restaurant…</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Loading menu and available tables</p>
        </div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
        <div className="surface-card w-full max-w-md rounded-3xl p-8 text-center shadow-[var(--shadow-lift)]">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertTriangle className="size-8" />
          </div>
          <h1 className="mt-5 text-2xl font-bold">Restaurant not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This restaurant link is unavailable or currently paused. Check the link or scan the QR code on your table.
          </p>
          <a
            href="/"
            className="press mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)]"
          >
            Enter another restaurant
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
      <button
        type="button"
        className="relative z-10 mx-auto block p-3 text-sm font-semibold text-primary"
        onClick={() => {
          sessionStorage.removeItem("tt-venue");
          sessionStorage.removeItem("active_table_number");
          location.replace("/");
        }}
      >
        Change restaurant
      </button>

      <div className="pointer-events-none absolute -top-40 left-1/2 size-[600px] -translate-x-1/2 rounded-full bg-surface-warm blur-3xl" />

      <div className="surface-card relative w-full max-w-lg rounded-3xl p-6 sm:p-8 shadow-[var(--shadow-lift)] animate-[var(--animate-fade-up)]">
        {/* Header Branding */}
        <div className="text-center">
          <div className="mx-auto grid size-20 place-items-center rounded-3xl gradient-warm text-primary-foreground shadow-[var(--shadow-lift)]">
            <QrCode className="size-10" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Dine-in Contactless Portal
          </p>
          <h1 className="mt-1.5 text-3xl font-bold">{restaurant.name}</h1>
          {restaurant.tagline && <p className="mt-1 text-sm text-muted-foreground">{restaurant.tagline}</p>}
          {restaurant.address && <p className="mt-0.5 text-xs text-muted-foreground">{restaurant.address}</p>}
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Star className="size-3.5 fill-accent text-accent" /> {restaurant.rating} · {restaurant.reviews} reviews
          </p>
        </div>

        {/* Instant Browse Menu Action (no login, no table required) */}
        <button
          type="button"
          onClick={() => openMenu(restaurant.table)}
          className="press mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-lift)]"
        >
          <UtensilsCrossed className="size-4" />
          {restaurant.table ? `Browse Menu · Table ${restaurant.table}` : "Browse Menu (No login needed)"}
          <ArrowRight className="size-4" />
        </button>

        {/* Quick Select Seated Tables */}
        {activeTables.length > 0 && (
          <div className="mt-6 border-t border-border pt-5">
            <p className="text-xs font-semibold text-muted-foreground">Select your table to order:</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {activeTables.slice(0, 12).map((t) => {
                const selected = restaurant.table === t.tableNumber;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openMenu(t.tableNumber)}
                    className={`press rounded-2xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                      selected
                        ? "border-primary bg-surface-warm text-primary"
                        : "border-border bg-card hover:border-primary hover:bg-surface-warm"
                    }`}
                  >
                    {t.tableNumber}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode Selector */}
        <div className="mt-6 flex rounded-2xl bg-surface p-1">
          <button
            type="button"
            onClick={() => setMode("entry")}
            className={`flex-1 rounded-xl py-2.5 text-xs font-semibold transition-all ${
              mode === "entry" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            Enter Table Number
          </button>
          <button
            type="button"
            onClick={() => setMode("qr")}
            className={`flex-1 rounded-xl py-2.5 text-xs font-semibold transition-all ${
              mode === "qr" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            Scan QR Code
          </button>
        </div>

        {/* Form 1: Enter Table Number */}
        {mode === "entry" && (
          <form onSubmit={handleTableSubmit} className="mt-4 space-y-3">
            <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
              <Search className="size-5 text-muted-foreground" />
              <input
                type="text"
                required
                placeholder="e.g. 1, 04, 12, T-01"
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value)}
                className="w-full bg-transparent text-base font-bold outline-none placeholder:font-normal placeholder:text-muted-foreground"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="press flex w-full items-center justify-center gap-2 rounded-full border border-border bg-card py-3.5 text-sm font-semibold text-foreground shadow-[var(--shadow-soft)] hover:border-primary hover:bg-surface-warm disabled:opacity-60"
            >
              {busy ? "Checking table..." : "View Menu & Order"}
              <ArrowRight className="size-4" />
            </button>
          </form>
        )}

        {/* Form 2: Scan QR info */}
        {mode === "qr" && (
          <div className="mt-4 text-center">
            <div className="relative mx-auto flex size-40 items-center justify-center rounded-3xl border-2 border-dashed border-primary/40 bg-surface-warm p-4">
              <QrCode className="size-20 text-primary animate-pulse" />
              <div className="absolute inset-x-0 bottom-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Point Phone Camera
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Scan the QR sticker on your table to jump straight to ordering, or tap your table number above.
            </p>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
          <ShieldCheck className="size-4 text-success" /> Instant menu access · {restaurant.name}
        </p>
      </div>
    </main>
  );
}
