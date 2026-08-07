import { Link } from "@tanstack/react-router";
import { Heart, Plus, Star, Timer } from "lucide-react";
import { toast } from "sonner";

import { VegDot } from "./VegDot";
import { useCart } from "@/lib/cart-store";
import { inr, type MenuItem } from "@/lib/menu-data";

export function FoodCard({ item }: { item: MenuItem }) {
  const { add, favorites, toggleFavorite } = useCart();
  const liked = favorites.includes(item.id);

  return (
    <article className="surface-card group relative overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
      <Link to="/item/$itemId" params={{ itemId: item.id }} className="block">
        <div className="relative aspect-[4/3] overflow-hidden">
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            width={800}
            height={800}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute left-3 top-3 flex gap-1.5">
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
          </div>
        </div>
      </Link>

      <button
        type="button"
        aria-label={liked ? "Remove from favorites" : "Add to favorites"}
        onClick={() => toggleFavorite(item.id)}
        className="press glass-panel absolute right-3 top-3 grid size-9 place-items-center rounded-full"
      >
        <Heart className={`size-4 ${liked ? "fill-primary text-primary" : "text-muted-foreground"}`} />
      </button>

      <div className="space-y-2.5 p-4">
        <div className="flex items-center gap-2">
          <VegDot veg={item.veg} />
          <h3 className="flex-1 truncate text-base font-semibold">{item.name}</h3>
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
        <div className="flex items-center justify-between pt-1">
          <span className="text-lg font-semibold">{inr(item.price)}</span>
          <button
            type="button"
            onClick={() => {
              add(item);
              toast.success(`${item.name} added`, { description: "Table " + "T-14" });
            }}
            className="press inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)]"
          >
            <Plus className="size-4" />
            Add
          </button>
        </div>
      </div>
    </article>
  );
}