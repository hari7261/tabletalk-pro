"use client";

import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, Star } from "lucide-react";
import { Suspense, useEffect, useMemo, useState } from "react";

import { CategoryChips } from "@/components/food/CategoryChips";
import { CustomerShell } from "@/components/food/CustomerShell";
import { FoodCard } from "@/components/food/FoodCard";
import { type MenuItem, type Category } from "@/lib/menu-data";
import { fetchCategories, fetchMenuItems } from "@/lib/services/menu";
import { fetchRestaurantInfo, type RestaurantInfo } from "@/lib/services/restaurant";

type SortKey = "popular" | "rating" | "price-low" | "price-high";

function MenuContent() {
  const searchParams = useSearchParams();
  const tableParam = searchParams.get("table");

  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("popular");
  const [vegOnly, setVegOnly] = useState(false);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [activeTableNumber, setActiveTableNumber] = useState("");

  const [restaurant, setRestaurant] = useState<RestaurantInfo>({
    name: "",
    tagline: "",
    address: "",
    table: "",
    rating: 0,
    reviews: 0,
  });

  // Resolve table number client-side only to avoid hydration mismatch
  useEffect(() => {
    const table = tableParam || localStorage.getItem("active_table_number") || "T-01";
    setActiveTableNumber(table);
    if (tableParam) {
      localStorage.setItem("active_table_number", tableParam);
    }
  }, [tableParam]);

  useEffect(() => {
    fetchRestaurantInfo().then((res) => {
      setRestaurant({
        ...res,
        table: activeTableNumber || res.table,
      });
    });
    fetchCategories().then((c) => setCats(c));
    fetchMenuItems().then((i) => setItems(i));
  }, [activeTableNumber]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((item) => {
      const matchCat = category === "all" || item.category === category;
      const matchVeg = !vegOnly || item.veg;
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.includes(q) ||
        item.ingredients.some((i) => i.toLowerCase().includes(q));
      return matchCat && matchVeg && matchQuery;
    });
    return filtered.sort((a, b) => {
      if (sort === "rating") return b.rating - a.rating;
      if (sort === "price-low") return a.price - b.price;
      if (sort === "price-high") return b.price - a.price;
      return Number(Boolean(b.popular)) - Number(Boolean(a.popular)) || b.reviews - a.reviews;
    });
  }, [category, query, sort, vegOnly, items]);

  return (
    <CustomerShell>
      <header className="rounded-b-[2.5rem] bg-surface-warm px-4 pb-6 pt-8">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Table {restaurant.table} · Dine in
          </p>
          <h1 className="mt-1 text-3xl font-bold">{restaurant.name}</h1>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Star className="size-4 fill-accent text-accent" /> {restaurant.rating} · {restaurant.reviews} reviews ·{" "}
            {restaurant.tagline}
          </p>

          <div className="mt-5 flex gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-full border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search dishes, cuisines, ingredients"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              aria-pressed={vegOnly}
              className={`press grid size-12 place-items-center rounded-full border shadow-[var(--shadow-soft)] ${
                vegOnly ? "border-success bg-success text-success-foreground" : "border-border bg-card"
              }`}
            >
              <SlidersHorizontal className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-5 pb-12">
        <CategoryChips activeCategory={category} onSelectCategory={setCategory} categories={cats} />

        <div className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto text-xs py-1">
          {(
            [
              ["popular", "Popularity"],
              ["rating", "Rating"],
              ["price-low", "Price: low"],
              ["price-high", "Price: high"],
            ] as [SortKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSort(key)}
              className={`press shrink-0 rounded-full px-4 py-2 font-bold tracking-wide transition-all duration-300 ${
                sort === key
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-md scale-102"
                  : "bg-white/60 dark:bg-slate-900/60 border border-slate-200/50 dark:border-slate-800/50 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:border-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <p className="mt-5 text-sm text-muted-foreground">{results.length} dishes</p>

        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((item) => (
            <FoodCard key={item.id} item={item} />
          ))}
        </div>

        {results.length === 0 && (
          <div className="surface-card mt-6 p-10 text-center">
            <p className="text-base font-semibold">Nothing matched that</p>
            <p className="mt-1 text-sm text-muted-foreground">Try another dish, cuisine or ingredient.</p>
          </div>
        )}
      </div>
    </CustomerShell>
  );
}

export default function MenuPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm font-semibold text-muted-foreground">Loading menu...</div>}>
      <MenuContent />
    </Suspense>
  );
}
