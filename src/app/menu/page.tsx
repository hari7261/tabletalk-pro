"use client";

import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, Star, ArrowUpDown, ChevronDown } from "lucide-react";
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
  const [rating4Plus, setRating4Plus] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);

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
    const table = tableParam || sessionStorage.getItem("active_table_number") || "";
    setActiveTableNumber(table);
    if (tableParam) {
      sessionStorage.setItem("active_table_number", tableParam);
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
      const matchRating = !rating4Plus || item.rating >= 4.0;
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.includes(q) ||
        item.ingredients.some((i) => i.toLowerCase().includes(q));
      return matchCat && matchVeg && matchRating && matchQuery;
    });
    return filtered.sort((a, b) => {
      if (sort === "rating") return b.rating - a.rating;
      if (sort === "price-low") return a.price - b.price;
      if (sort === "price-high") return b.price - a.price;
      return Number(Boolean(b.popular)) - Number(Boolean(a.popular)) || b.reviews - a.reviews;
    });
  }, [category, query, sort, vegOnly, rating4Plus, items]);

  return (
    <CustomerShell>
      <header className="rounded-b-[2.5rem] bg-surface-warm px-4 pb-6 pt-8">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            {restaurant.table ? (
              <>
                Table {restaurant.table} · Dine in ·{" "}
                <a
                  href={restaurant.slug ? `/${restaurant.slug}` : "/"}
                  className="underline underline-offset-2"
                >
                  Change
                </a>
              </>
            ) : (
              <>
                Browsing menu ·{" "}
                <a
                  href={restaurant.slug ? `/${restaurant.slug}` : "/"}
                  className="underline underline-offset-2"
                >
                  Select table
                </a>
              </>
            )}
          </p>
          <h1 className="mt-1 text-3xl font-bold">{restaurant.name}</h1>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Star className="size-4 fill-accent text-accent" /> {restaurant.rating} · {restaurant.reviews} reviews
            {restaurant.tagline ? ` · ${restaurant.tagline}` : ""}
          </p>

          <div className="mt-5">
            <div className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search dishes, cuisines, ingredients"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-5 pb-12">
        <CategoryChips activeCategory={category} onSelectCategory={setCategory} categories={cats} />

        <div className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto text-xs py-2 px-1">
          {/* 1. Sort By Button with Dropdown */}
          <div className="relative shrink-0">
            <button
              onClick={() => setSortDropdownOpen(!sortDropdownOpen)}
              className={`press flex items-center gap-1.5 rounded-full border px-4 py-2.5 font-bold tracking-wide transition-all duration-300 ${
                sort !== "popular"
                  ? "border-orange-500 bg-orange-50 text-orange-600"
                  : "border-slate-200/60 bg-white/90 text-slate-500 hover:border-slate-300 hover:text-slate-700"
              }`}
            >
              <ArrowUpDown className="size-3.5" />
              <span>
                {sort === "popular" && "Sort by"}
                {sort === "rating" && "Rating"}
                {sort === "price-low" && "Price: Low to High"}
                {sort === "price-high" && "Price: High to Low"}
              </span>
              <ChevronDown className={`size-3.5 transition-transform duration-200 ${sortDropdownOpen ? "rotate-180" : ""}`} />
            </button>
            
            {sortDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setSortDropdownOpen(false)} />
                <div className="absolute left-0 mt-2 z-50 w-44 rounded-2xl bg-white border border-slate-100 p-1.5 shadow-xl animate-in fade-in slide-in-from-top-2 duration-200">
                  {[
                    ["popular", "Popularity"],
                    ["rating", "Rating"],
                    ["price-low", "Price: Low to High"],
                    ["price-high", "Price: High to Low"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => {
                        setSort(key as SortKey);
                        setSortDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-xl transition-colors ${
                        sort === key
                          ? "bg-orange-500 text-white"
                          : "text-slate-500 hover:bg-orange-50/50 hover:text-orange-500"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* 2. Rating 4.0+ Button */}
          <button
            onClick={() => setRating4Plus(!rating4Plus)}
            className={`press shrink-0 flex items-center gap-1.5 rounded-full border px-4 py-2.5 font-bold tracking-wide transition-all duration-300 ${
              rating4Plus
                ? "border-orange-500 bg-orange-50 text-orange-600"
                : "border-slate-200/60 bg-white/90 text-slate-500 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            <Star className={`size-3.5 ${rating4Plus ? "fill-orange-500 text-orange-500" : ""}`} />
            <span>Rating 4.0+</span>
            <ChevronDown className="size-3.5" />
          </button>

          {/* 3. Price Filter */}
          <button
            onClick={() => {
              if (sort === "price-low") {
                setSort("price-high");
              } else if (sort === "price-high") {
                setSort("popular");
              } else {
                setSort("price-low");
              }
            }}
            className={`press shrink-0 flex items-center gap-1.5 rounded-full border px-4 py-2.5 font-bold tracking-wide transition-all duration-300 ${
              sort === "price-low" || sort === "price-high"
                ? "border-orange-500 bg-orange-50 text-orange-600"
                : "border-slate-200/60 bg-white/90 text-slate-500 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            <span className="font-extrabold text-[13px] leading-none">₹</span>
            <span>
              {sort === "price-low" ? "Price: Low-High" : sort === "price-high" ? "Price: High-Low" : "Price"}
            </span>
            <ChevronDown className="size-3.5" />
          </button>

          {/* 4. Veg Only Toggle */}
          <button
            onClick={() => setVegOnly(!vegOnly)}
            className={`press shrink-0 flex items-center gap-1.5 rounded-full border px-4 py-2.5 font-bold tracking-wide transition-all duration-300 ${
              vegOnly
                ? "border-green-500 bg-green-50/60 text-green-600"
                : "border-slate-200/60 bg-white/90 text-slate-500 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Veg Only</span>
            <ChevronDown className="size-3.5" />
          </button>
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

