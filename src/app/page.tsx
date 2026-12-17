"use client";

import { useRouter } from "next/navigation";
import { QrCode, Search, Star, ArrowRight, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { fetchRestaurantInfo, type RestaurantInfo } from "@/lib/services/restaurant";
import { fetchRestaurantTables, validateTableNumberOrToken, type RestaurantTableData } from "@/lib/services/tables";

export default function TableEntryLandingPage() {
  const router = useRouter();
  const [tableInput, setTableInput] = useState("");
  const [busy, setBusy] = useState(false);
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
    fetchRestaurantInfo().then((res) => setRestaurant(res));
    fetchRestaurantTables(true).then((tables) => setActiveTables(tables));
  }, []);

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

    // Persist active table selection
    sessionStorage.setItem("active_table_number", res.tableNumber);
    toast.success(`Seated at ${res.tableNumber}`, { description: "Opening menu..." });
    window.location.assign(`/menu?table=${encodeURIComponent(res.tableNumber)}`);
  };

  const handleQuickSelectTable = (tableNum: string) => {
    sessionStorage.setItem("active_table_number", tableNum);
    toast.success(`Seated at ${tableNum}`, { description: "Opening menu..." });
    window.location.assign(`/menu?table=${encodeURIComponent(tableNum)}`);
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
      <button type="button" className="relative z-10 mx-auto block p-3 text-sm font-semibold text-primary" onClick={()=>{sessionStorage.removeItem("tt-venue");sessionStorage.removeItem("active_table_number");location.replace("/")}}>Change restaurant</button>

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
          <p className="mt-1 text-sm text-muted-foreground">{restaurant.tagline}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Star className="size-3.5 fill-accent text-accent" /> {restaurant.rating} · {restaurant.reviews} reviews
          </p>
        </div>

        {/* Mode Selector */}
        <div className="mt-6 flex rounded-2xl bg-surface p-1">
          <button
            type="button"
            onClick={() => setMode("entry")}
            className={`flex-1 rounded-xl py-2.5 text-xs font-semibold transition-all ${mode === "entry" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
          >
            Enter Table Number
          </button>
          <button
            type="button"
            onClick={() => setMode("qr")}
            className={`flex-1 rounded-xl py-2.5 text-xs font-semibold transition-all ${mode === "qr" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
          >
            Scan QR Code
          </button>
        </div>

        {/* Form 1: Enter Table Number */}
        {mode === "entry" && (
          <form onSubmit={handleTableSubmit} className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Your Table Number</label>
              <div className="mt-1 flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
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
            </div>

            <button
              type="submit"
              disabled={busy}
              className="press flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-base font-semibold text-primary-foreground shadow-[var(--shadow-lift)] disabled:opacity-60"
            >
              {busy ? "Validating table..." : "View Menu & Order"}
              <ArrowRight className="size-5" />
            </button>
          </form>
        )}

        {/* Form 2: Scan / Quick Select Active Tables */}
        {mode === "qr" && (
          <div className="mt-6 text-center">
            <div className="relative mx-auto flex size-44 items-center justify-center rounded-3xl border-2 border-dashed border-primary/40 bg-surface-warm p-4">
              <QrCode className="size-24 text-primary animate-pulse" />
              <div className="absolute inset-x-0 bottom-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Camera Viewfinder
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Point phone camera at table QR sticker or select your table below.</p>
          </div>
        )}

        {/* Quick Select Seated Tables */}
        <div className="mt-6 border-t border-border pt-5">
          <p className="text-xs font-semibold text-muted-foreground">Or select from available tables:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {activeTables.slice(0, 8).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleQuickSelectTable(t.tableNumber)}
                className="press rounded-2xl border border-border bg-card px-3.5 py-2 text-xs font-bold transition-colors hover:border-primary hover:bg-surface-warm"
              >
                {t.tableNumber}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
          <ShieldCheck className="size-4 text-success" /> Direct database table validation · {restaurant.name}
        </p>
      </div>
    </main>
  );
}


