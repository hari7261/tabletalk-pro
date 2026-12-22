"use client";

import { db, venue } from "@/lib/venue";
import Link from "next/link";
import { ChevronLeft, Minus, Plus, Tag, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { CustomerShell } from "@/components/food/CustomerShell";
import { useCart } from "@/lib/cart-store";
import { inr, type MenuItem } from "@/lib/menu-data";
import { fetchMenuItems } from "@/lib/services/menu";
import { fetchRestaurantInfo, type RestaurantInfo } from "@/lib/services/restaurant";

export default function CartPage() {
  const {
    lines,
    setQty,
    remove,
    subtotal,
    discount,
    tax,
    total,
    coupon,
    applyCoupon,
    removeCoupon,
    timeLeft,
  } = useCart();
  const [code, setCode] = useState("");
  const [menuList, setMenuList] = useState<MenuItem[]>([]);
  const [channels, setChannels] = useState<{
    online: boolean;
    counter: boolean;
    restaurantOnline: boolean;
    gatewayReady: boolean;
  }>();
  useEffect(() => {
    venue()
      .then(async (r) => {
        const { data } = await db.rpc("tt_channels", { r });
        const gateway = await fetch("/api/razorpay/availability")
          .then((res) => res.json())
          .catch(() => ({ enabled: false }));
        const restaurantOnline = !!data?.online;
        const gatewayReady = !!gateway?.enabled;
        setChannels({
          online: restaurantOnline && gatewayReady,
          counter: !!data?.counter,
          restaurantOnline,
          gatewayReady,
        });
      })
      .catch(() =>
        setChannels({
          online: false,
          counter: false,
          restaurantOnline: false,
          gatewayReady: false,
        }),
      );
  }, []);
  const [restaurant, setRestaurant] = useState<RestaurantInfo>({
    name: "Restaurant",
    tagline: "",
    address: "",
    table: "",
    rating: 0,
    reviews: 0,
  });

  useEffect(() => {
    const savedTable =
      typeof window !== "undefined" ? sessionStorage.getItem("active_table_number") || "" : "";
    fetchRestaurantInfo().then((res) => {
      setRestaurant({
        ...res,
        table: savedTable || res.table,
      });
    });
    fetchMenuItems().then((items) => setMenuList(items));
  }, []);

  if (lines.length === 0) {
    return (
      <CustomerShell>
        <div className="mx-auto grid min-h-[70vh] max-w-md place-items-center px-6 text-center">
          <div>
            <div className="mx-auto grid size-20 place-items-center rounded-3xl bg-surface-warm text-3xl">
              🍽️
            </div>
            <h1 className="mt-5 text-2xl font-bold">Your cart is empty</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Add something delicious from the menu at table {restaurant.table}.
            </p>
            <Link
              href="/menu"
              className="press mt-6 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
            >
              Browse menu
            </Link>
          </div>
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell>
      <header className="flex items-center gap-3 px-4 pb-2 pt-6">
        <Link
          href="/menu"
          aria-label="Back"
          className="press grid size-10 place-items-center rounded-full bg-card"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Your order</h1>
          <p className="text-xs text-muted-foreground">
            {restaurant.table ? `Table ${restaurant.table} · Dine in` : "No table selected yet · Dine in"}
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-4 pb-12">
        {timeLeft > 0 && (
          <div className="flex items-center gap-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 p-4 border border-amber-200/50 text-amber-800 dark:text-amber-300 animate-in fade-in slide-in-from-top-2 duration-300">
            <span className="text-xl">⏱️</span>
            <div className="flex-1 text-xs sm:text-sm">
              <span className="font-bold">Cart expires soon!</span> Complete your order within{" "}
              <span className="font-extrabold text-amber-600 dark:text-amber-400">
                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, "0")}
              </span>{" "}
              to reserve these table-side items.
            </div>
          </div>
        )}
        <div className="surface-card divide-y divide-border">
          {lines.map((line) => {
            const item = menuList.find((m) => m.id === line.itemId);
            const title = line.itemTitle || item?.name || "Ordered Item";
            const price = line.unitPrice || item?.price || 0;
            const image = item?.image || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800";
            return (
              <div key={line.key} className="flex gap-3 p-4">
                <img
                  src={image}
                  alt={title}
                  loading="lazy"
                  width={800}
                  height={800}
                  className="size-20 shrink-0 rounded-2xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{title}</p>
                  {line.options.length > 0 && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{line.options.join(" · ")}</p>
                  )}
                  <p className="mt-1 text-sm font-semibold">{inr((price + line.optionsPrice) * line.qty)}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex items-center gap-3 rounded-full border border-border px-3 py-1.5">
                      <button
                        type="button"
                        aria-label="Decrease"
                        onClick={() => setQty(line.key, line.qty - 1)}
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-4 text-center text-sm font-semibold">{line.qty}</span>
                      <button
                        type="button"
                        aria-label="Increase"
                        onClick={() => setQty(line.key, line.qty + 1)}
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(line.key)}
                      className="text-xs text-muted-foreground hover:text-primary"
                    >
                      <Trash2 className="mr-1 inline size-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="surface-card p-4">
          <p className="mb-3 inline-flex items-center gap-2 text-sm font-semibold">
            <Tag className="size-4 text-primary" /> Coupons & offers
          </p>
          {coupon ? (
            <div className="flex items-center justify-between rounded-2xl bg-surface-warm px-4 py-3">
              <span className="text-sm font-semibold">{coupon} applied</span>
              <button
                type="button"
                onClick={removeCoupon}
                className="text-xs text-muted-foreground underline"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter promo code"
                className="flex-1 rounded-full border border-border bg-card px-4 py-3 text-sm uppercase outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (applyCoupon(code)) toast.success("Coupon applied");
                  else toast.error("That coupon isn't valid");
                }}
                className="press rounded-full bg-foreground px-5 text-sm font-semibold text-background"
              >
                Apply
              </button>
            </div>
          )}
        </div>

        <div className="surface-card space-y-2 p-4 text-sm">
          <Row label="Item total" value={inr(subtotal)} />
          {discount > 0 && <Row label="Coupon discount" value={`− ${inr(discount)}`} accent />}
          <Row label="GST" value={inr(tax)} />
          <Row label="Table service" value="Free" />
          <div className="mt-2 flex items-center justify-between border-t border-border pt-3 text-base font-semibold">
            <span>Grand total</span>
            <span>{inr(total)}</span>
          </div>

          {!restaurant.table && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <span>Select your table before placing your order.</span>
              <a
                href={restaurant.slug ? `/${restaurant.slug}` : "/"}
                className="shrink-0 rounded-full bg-amber-600 px-3 py-1.5 font-semibold text-white"
              >
                Choose table
              </a>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            {channels && !channels.counter && !channels.online && (
              <p className="text-sm text-muted-foreground">Ordering is currently unavailable at this location.</p>
            )}
            {channels?.counter && (
              <Link
                href="/checkout?mode=counter"
                className="press flex-1 rounded-full border border-blue-500/20 bg-blue-500/10 backdrop-blur-md py-3.5 text-center text-sm font-semibold text-blue-600 hover:bg-blue-500/20 active:scale-95 shadow-[0_4px_16px_rgba(59,130,246,0.08)] transition-all duration-300"
              >
                Pay at counter
              </Link>
            )}
            {channels?.online && (
              <Link
                href="/checkout?mode=online"
                className="press flex-[1.4] rounded-full bg-primary py-3.5 text-center text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:bg-primary/95 transition-colors"
              >
                Pay now · {inr(total)}
              </Link>
            )}
          </div>
          {channels?.restaurantOnline && !channels.gatewayReady && (
            <p className="mt-3 rounded-2xl bg-surface-warm px-4 py-2.5 text-xs text-muted-foreground">
              Online payments (UPI, Cards, Wallets) are not set up on this site yet.{" "}
              {channels.counter ? "Please use Pay at counter for now." : "Ask the staff to enable payment options."}
            </p>
          )}
        </div>
      </div>
    </CustomerShell>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={accent ? "font-semibold text-success" : "font-medium"}>{value}</span>
    </div>
  );
}
