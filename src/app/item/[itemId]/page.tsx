"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, Heart, Minus, Plus, Star, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { CustomerShell } from "@/components/food/CustomerShell";
import { FoodCard } from "@/components/food/FoodCard";
import { VegDot } from "@/components/food/VegDot";
import { useCart } from "@/lib/cart-store";
import { customizations, inr, type MenuItem, type MenuItemAddon } from "@/lib/menu-data";
import { fetchItemAddons, fetchMenuItems } from "@/lib/services/menu";

export default function ItemPage() {
  const params = useParams();
  const itemId = params.itemId as string;
  const router = useRouter();

  const [item, setItem] = useState<MenuItem | null>(null);
  const [allItems, setAllItems] = useState<MenuItem[]>([]);
  const [itemAddons, setItemAddons] = useState<MenuItemAddon[]>(customizations);
  const [loading, setLoading] = useState(true);

  const { add, lines, setQty, favorites, toggleFavorite } = useCart();
  const [selected, setSelected] = useState<string[]>([]);
  const cartItem = lines.find((l) => l.itemId === itemId);

  useEffect(() => {
    fetchMenuItems().then((items) => {
      setAllItems(items);
      const matched = items.find((m) => m.id === itemId);
      setItem(matched || null);
      setLoading(false);
    });

    fetchItemAddons(itemId).then((addons) => {
      if (addons && addons.length > 0) {
        setItemAddons(addons);
      }
    });
  }, [itemId]);

  if (loading) {
    return (
      <CustomerShell>
        <div className="grid min-h-screen place-items-center px-6 text-center">
          <p className="text-sm font-semibold text-muted-foreground animate-pulse">Loading dish details...</p>
        </div>
      </CustomerShell>
    );
  }

  if (!item) {
    return (
      <CustomerShell>
        <div className="grid min-h-screen place-items-center px-6 text-center">
          <div>
            <h1 className="text-2xl font-bold">Dish not found</h1>
            <Link href="/menu" className="mt-4 inline-block text-primary underline">
              Back to menu
            </Link>
          </div>
        </div>
      </CustomerShell>
    );
  }

  const chosen = itemAddons.filter((c) => selected.includes(c.id));
  const unit = item.price + chosen.reduce((s, c) => s + c.price, 0);
  const liked = favorites.includes(item.id);
  const recommended = allItems.filter((m) => m.id !== item.id).slice(0, 3);

  return (
    <CustomerShell>
      <div className="relative">
        <img
          src={item.image}
          alt={item.name}
          width={800}
          height={800}
          className="h-80 w-full object-cover sm:h-[26rem]"
        />
        <Link
          href="/menu"
          className="press glass-panel absolute left-4 top-4 grid size-10 place-items-center rounded-full"
          aria-label="Back to menu"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <button
          type="button"
          aria-label="Toggle favorite"
          onClick={() => toggleFavorite(item.id)}
          className="press glass-panel absolute right-4 top-4 grid size-10 place-items-center rounded-full"
        >
          <Heart className={`size-5 ${liked ? "fill-primary text-primary" : ""}`} />
        </button>
      </div>

      <div className="relative mx-auto -mt-8 max-w-3xl rounded-t-[2.5rem] bg-background px-4 pt-6 pb-16">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <span className="mt-1 shrink-0">
              <VegDot veg={item.veg} />
            </span>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-bold break-words">{item.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground break-words">{item.description}</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2.5 shrink-0">
            <span className="text-xl font-bold">{inr(item.price)}</span>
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
            ) : (
              <button
                type="button"
                onClick={() => {
                  add(item, 1, chosen);
                  toast.success(`${item.name} added to cart`);
                }}
                className="press inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:scale-[1.03] active:scale-[0.97] transition-all"
              >
                <Plus className="size-4" />
                Add
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Pill>
            <Star className="size-3.5 fill-accent text-accent" /> {item.rating} ({item.reviews})
          </Pill>
          <Pill>
            <Timer className="size-3.5" /> {item.prepTime} min
          </Pill>
          <Pill>{item.nutrition.calories} kcal</Pill>
          <Pill>{item.veg ? "Pure veg" : "Contains meat"}</Pill>
        </div>

        <Section title="Ingredients">
          <div className="flex flex-wrap gap-2">
            {item.ingredients.map((ing: string) => (
              <span key={ing} className="rounded-full bg-surface px-3 py-1.5 text-sm text-muted-foreground">
                {ing}
              </span>
            ))}
          </div>
        </Section>

        <Section title="Nutrition">
          <div className="grid grid-cols-4 gap-2">
            {[
              ["Calories", `${item.nutrition.calories}`],
              ["Protein", `${item.nutrition.protein}g`],
              ["Carbs", `${item.nutrition.carbs}g`],
              ["Fat", `${item.nutrition.fat}g`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-surface p-3 text-center">
                <p className="text-sm font-semibold">{value}</p>
                <p className="text-[11px] text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Customise">
          <div className="grid gap-2 sm:grid-cols-2">
            {itemAddons.map((c) => {
              const on = selected.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setSelected((prev) => (on ? prev.filter((s) => s !== c.id) : [...prev, c.id]))
                  }
                  className={`press flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition-colors ${on ? "border-primary bg-surface-warm" : "border-border bg-card"
                    }`}
                >
                  <span className="font-medium">{c.label}</span>
                  <span className="text-muted-foreground">{c.price ? `+${inr(c.price)}` : "Free"}</span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Goes well with">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((r) => (
              <FoodCard key={r.id} item={r} />
            ))}
          </div>
        </Section>
      </div>

    </CustomerShell>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 font-medium text-muted-foreground">
      {children}
    </span>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
