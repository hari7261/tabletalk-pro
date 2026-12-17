"use client";

import Link from "next/link";
import { Heart, Plus, Minus, Star, Timer } from "lucide-react";
import { toast } from "sonner";

import { VegDot } from "./VegDot";
import { useCart } from "@/lib/cart-store";
import { inr, type MenuItem } from "@/lib/menu-data";

export function FoodCard({ item }: { item: MenuItem }) {
  const { add, lines, setQty, favorites, toggleFavorite } = useCart();
  const liked = favorites.includes(item.id);
  const cartItem = lines.find((l) => l.itemId === item.id);

  return (
    <article className="surface-card group relative overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
      <Link prefetch={false} href={`/item/${item.id}`} className="block group/link">
        <div className="relative aspect-[4/3] overflow-hidden">
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            width={800}
            height={800}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {item.isAvailable === false ? (
              <span className="rounded-full bg-destructive px-2.5 py-1 text-[11px] font-semibold text-destructive-foreground shadow-[var(--shadow-soft)]">
                Sold Out
              </span>
            ) : (
              <>
                {item.popular && (
                  <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground shadow-[var(--shadow-soft)]">
                    Popular
                  </span>
                )}
                {item.chefSpecial && (
                  <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground shadow-[var(--shadow-soft)]">
                    Chef Special
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        <div className="space-y-2.5 p-4 pb-0">
          <div className="flex items-center gap-2">
            <VegDot veg={item.veg} />
            <h3 className="flex-1 truncate text-base font-semibold group-hover/link:text-primary transition-colors">{item.name}</h3>
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Star className="size-3.5 fill-accent text-accent" />
              {item.rating}
            </span>
            <span className="inline-flex items-center gap-1">
              <Timer className="size-3.5" />
              {item.prepTime} min
            </span>
            <span>{item.reviews} reviews</span>
          </div>
        </div>
      </Link>

      <button
        type="button"
        aria-label={liked ? "Remove from favorites" : "Add to favorites"}
        onClick={() => toggleFavorite(item.id)}
        className="press glass-panel absolute right-3 top-3 grid size-9 place-items-center rounded-full z-10"
      >
        <Heart className={`size-4 ${liked ? "fill-primary text-primary" : "text-muted-foreground"}`} />
      </button>

      <div className="p-4 pt-2">
        <div className="flex items-center justify-between pt-1">
          <span className="text-lg font-semibold">{inr(item.price)}</span>
          {cartItem ? (
            <div className="flex items-center gap-2 bg-primary/10 rounded-full p-1 border border-primary/20 transition-all duration-300">
              <button
                type="button"
                onClick={() => {
                  setQty(cartItem.key, cartItem.qty - 1);
                  if (cartItem.qty - 1 === 0) {
                    toast.success(`Removed ${item.name} from cart`);
                  }
                }}
                className="press grid size-7 place-items-center rounded-full bg-white dark:bg-white text-primary shadow-[0_2px_4px_rgba(0,0,0,0.06)] hover:bg-rose-50 dark:hover:bg-rose-50 active:scale-90 transition-all"
                aria-label="Decrease quantity"
              >
                <Minus className="size-3.5" />
              </button>
              <span className="w-5 text-center text-sm font-bold text-primary select-none">{cartItem.qty}</span>
              <button
                type="button"
                onClick={() => {
                  setQty(cartItem.key, cartItem.qty + 1);
                }}
                className="press grid size-7 place-items-center rounded-full bg-primary text-white shadow-[0_2px_4px_rgba(229,57,53,0.15)] hover:bg-primary/95 active:scale-90 transition-all"
                aria-label="Increase quantity"
              >
                <Plus className="size-3.5" />
              </button>
            </div>
          ) : item.isAvailable === false ? (
            <span className="inline-flex items-center rounded-full bg-muted px-3.5 py-1.5 text-xs font-semibold text-muted-foreground cursor-not-allowed">
              Sold out
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                add(item);
                const activeTable = typeof window !== "undefined" ? localStorage.getItem("active_table_number") : null;
                const desc = activeTable ? `Added for Table ${activeTable}` : "Added to your order";
                toast.success(`${item.name} added`, { description: desc });
              }}
              className="press inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:scale-[1.03] active:scale-[0.97] transition-all"
            >
              <Plus className="size-4" />
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
