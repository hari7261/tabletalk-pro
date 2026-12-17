"use client";
import {StaffMenu,useStaff} from "@/components/Access";

import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Edit3,
  ExternalLink,
  Flame,
  LayoutGrid,
  Loader2,
  MessageSquareHeart,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { VegDot } from "@/components/food/VegDot";
import { inr, type Category, type MenuItem } from "@/lib/menu-data";
import {
  createMenuItem,
  deleteMenuItem,
  fetchCategories,
  fetchItemRawAddons,
  fetchMenuItems,
  toggleMenuItemStock,
  updateMenuItem,
  type MenuItemInput,
} from "@/lib/services/menu";

type StockFilter = "all" | "in_stock" | "out_of_stock";
type DietFilter = "all" | "veg" | "non_veg";

export default function StockManagementPage() {
  const staff=useStaff();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [dietFilter, setDietFilter] = useState<DietFilter>("all");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPrice, setFormPrice] = useState<string>("250");
  const [formCategory, setFormCategory] = useState("mains");
  const [formVeg, setFormVeg] = useState(true);
  const [formImage, setFormImage] = useState("");
  const [formPrepTime, setFormPrepTime] = useState("15");
  const [formRating, setFormRating] = useState("4.8");
  const [formReviews, setFormReviews] = useState("0");
  const [formPopular, setFormPopular] = useState(false);
  const [formChefSpecial, setFormChefSpecial] = useState(false);
  const [formInStock, setFormInStock] = useState(true);
  const [formIngredients, setFormIngredients] = useState("");
  const [formCalories, setFormCalories] = useState("450");
  const [formProtein, setFormProtein] = useState("18");
  const [formCarbs, setFormCarbs] = useState("50");
  const [formFat, setFormFat] = useState("12");
  const [formAddons, setFormAddons] = useState<{ name: string; price: number }[]>([
    { name: "Extra Cheese", price: 40 },
    { name: "Extra Sauce", price: 0 },
  ]);

  // Delete Confirmation State
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [fetchedItems, fetchedCategories] = await Promise.all([
        fetchMenuItems(),
        fetchCategories(),
      ]);
      setItems(fetchedItems);
      setCategories(fetchedCategories);
    } catch {
      toast.error("Failed to load inventory data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Open Add Modal
  const openAddModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormDesc("");
    setFormPrice("250");
    setFormCategory(categories[0]?.id || "mains");
    setFormVeg(true);
    setFormImage("");
    setFormPrepTime("15");
    setFormRating("4.8");
    setFormReviews("0");
    setFormPopular(false);
    setFormChefSpecial(false);
    setFormInStock(true);
    setFormIngredients("");
    setFormCalories("450");
    setFormProtein("18");
    setFormCarbs("50");
    setFormFat("12");
    setFormAddons([
      { name: "Extra Cheese", price: 40 },
      { name: "Extra Sauce", price: 0 },
    ]);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormDesc(item.description);
    setFormPrice(String(item.price));
    setFormCategory(item.category);
    setFormVeg(item.veg);
    setFormImage(item.image);
    setFormPrepTime(String(item.prepTime || 15));
    setFormRating(String(item.rating ?? 4.8));
    setFormReviews(String(item.reviews ?? 0));
    setFormPopular(Boolean(item.popular));
    setFormChefSpecial(Boolean(item.chefSpecial));
    setFormInStock(item.isAvailable !== false);
    setFormIngredients(Array.isArray(item.ingredients) ? item.ingredients.join(", ") : "");
    setFormCalories(String(item.nutrition?.calories ?? 450));
    setFormProtein(String(item.nutrition?.protein ?? 18));
    setFormCarbs(String(item.nutrition?.carbs ?? 50));
    setFormFat(String(item.nutrition?.fat ?? 12));
    setFormAddons([]);

    // Fetch item addons from database
    fetchItemRawAddons(item.id).then((addons) => {
      if (addons && addons.length > 0) {
        setFormAddons(addons);
      } else {
        setFormAddons([
          { name: "Extra Cheese", price: 40 },
          { name: "Extra Sauce", price: 0 },
        ]);
      }
    });

    setIsModalOpen(true);
  };

  // Save (Create or Update)
  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error("Please enter an item name");
      return;
    }
    const priceNum = Number(formPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      toast.error("Please enter a valid price");
      return;
    }

    setSubmitting(true);
    try {
      const parsedIngredients = formIngredients
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const parsedNutrition = {
        calories: Math.max(0, Number(formCalories) || 0),
        protein: Math.max(0, Number(formProtein) || 0),
        carbs: Math.max(0, Number(formCarbs) || 0),
        fat: Math.max(0, Number(formFat) || 0),
      };

      const validAddons = formAddons
        .map((a) => ({ name: a.name.trim(), price: Math.max(0, Number(a.price) || 0) }))
        .filter((a) => a.name.length > 0);

      const payload: MenuItemInput = {
        name: formName.trim(),
        description: formDesc.trim() || "Delicious freshly prepared dish.",
        price: priceNum,
        category: formCategory,
        veg: formVeg,
        image:
          formImage.trim() ||
          "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80",
        prepTime: Number(formPrepTime) || 15,
        rating: Math.min(5, Math.max(1, Number(formRating) || 4.8)),
        reviewsCount: Math.max(0, Number(formReviews) || 0),
        popular: formPopular,
        chefSpecial: formChefSpecial,
        isAvailable: formInStock,
        ingredients: parsedIngredients,
        nutrition: parsedNutrition,
        addons: validAddons,
      };

      if (editingItem) {
        const res = await updateMenuItem(editingItem.id, payload);
        if (!res.success) throw new Error(res.error);
        toast.success(`Updated ${payload.name}`);
      } else {
        const res = await createMenuItem(payload);
        if (!res.success) throw new Error(res.error);
        toast.success(`Added ${payload.name} to menu`);
      }

      setIsModalOpen(false);
      loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving menu item";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Stock Status (Active / Inactive)
  const handleToggleStock = async (item: MenuItem) => {
    const nextStatus = item.isAvailable === false ? true : false;
    // Optimistic update
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, isAvailable: nextStatus } : i))
    );

    const res = await toggleMenuItemStock(item.id, nextStatus);
    if (res.success) {
      toast.success(
        nextStatus ? `${item.name} is now In Stock (Active)` : `${item.name} is now Out of Stock (Inactive)`
      );
    } else {
      toast.error("Failed to update stock status");
      // Rollback
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isAvailable: !nextStatus } : i))
      );
    }
  };

  // Delete Item
  const handleDeleteItem = async (id: string) => {
    setDeleting(true);
    try {
      const res = await deleteMenuItem(id);
      if (!res.success) throw new Error(res.error);
      toast.success("Menu item removed");
      setDeleteConfirmId(null);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete item";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  // Filtered List
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Search
      const matchesSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.description.toLowerCase().includes(search.toLowerCase());

      // Category
      const matchesCategory =
        selectedCategory === "all" || item.category === selectedCategory;

      // Stock
      const isAvailable = item.isAvailable !== false;
      const matchesStock =
        stockFilter === "all"
          ? true
          : stockFilter === "in_stock"
          ? isAvailable
          : !isAvailable;

      // Diet
      const matchesDiet =
        dietFilter === "all" ? true : dietFilter === "veg" ? item.veg : !item.veg;

      return matchesSearch && matchesCategory && matchesStock && matchesDiet;
    });
  }, [items, search, selectedCategory, stockFilter, dietFilter]);

  const inStockCount = items.filter((i) => i.isAvailable !== false).length;
  const outOfStockCount = items.filter((i) => i.isAvailable === false).length;

  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Top Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {staff.admin && (<Link
              href="/admin"
              aria-label="Back to Admin"
              className="press grid size-10 place-items-center rounded-full bg-card border border-border hover:bg-surface transition-colors"
            >
              <ArrowLeft className="size-5" />
            </Link>)}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">Stock & Menu Items</h1>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {items.length} items
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                Manage stock availability, pricing, and restaurant dishes
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StaffMenu/>
            <Link
              href="/admin/tables"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <LayoutGrid className="size-4" /> Tables
            </Link>
            {staff.feedback && (<Link
              href="/admin/feedback"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <MessageSquareHeart className="size-4 text-rose-500" /> Feedback
            </Link>)}
            <button
              type="button"
              onClick={openAddModal}
              className="press inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:opacity-95 transition-opacity"
            >
              <Plus className="size-4" /> Add New Item
            </button>
          </div>
        </div>

        {/* Inventory Summary Cards */}
        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="surface-card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Package className="size-4 text-primary" /> Total Items
            </div>
            <p className="mt-1 text-2xl font-bold">{items.length}</p>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <CheckCircle2 className="size-4 text-success" /> In Stock (Active)
            </div>
            <p className="mt-1 text-2xl font-bold text-success">{inStockCount}</p>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <XCircle className="size-4 text-destructive" /> Out of Stock
            </div>
            <p className="mt-1 text-2xl font-bold text-destructive">{outOfStockCount}</p>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <ChefHat className="size-4 text-primary" /> Categories
            </div>
            <p className="mt-1 text-2xl font-bold">{categories.length}</p>
          </div>
        </section>

        {/* Filter Controls Bar */}
        <section className="mt-6 space-y-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Search Box */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search dish name or description..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-full border border-border bg-card py-2.5 pl-10 pr-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* Status & Diet Filters */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              {/* Stock Filter */}
              <div className="inline-flex rounded-full border border-border bg-card p-1">
                <button
                  type="button"
                  onClick={() => setStockFilter("all")}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    stockFilter === "all" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground"
                  }`}
                >
                  All ({items.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter("in_stock")}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    stockFilter === "in_stock" ? "bg-success text-success-foreground font-semibold" : "text-muted-foreground"
                  }`}
                >
                  In Stock ({inStockCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter("out_of_stock")}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    stockFilter === "out_of_stock" ? "bg-destructive text-destructive-foreground font-semibold" : "text-muted-foreground"
                  }`}
                >
                  Out of Stock ({outOfStockCount})
                </button>
              </div>

              {/* Diet Filter */}
              <div className="inline-flex rounded-full border border-border bg-card p-1">
                <button
                  type="button"
                  onClick={() => setDietFilter("all")}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    dietFilter === "all" ? "bg-foreground text-background font-semibold" : "text-muted-foreground"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setDietFilter("veg")}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    dietFilter === "veg" ? "bg-success/20 text-success font-semibold" : "text-muted-foreground"
                  }`}
                >
                  🟢 Veg
                </button>
                <button
                  type="button"
                  onClick={() => setDietFilter("non_veg")}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    dietFilter === "non_veg" ? "bg-destructive/20 text-destructive font-semibold" : "text-muted-foreground"
                  }`}
                >
                  🔴 Non-veg
                </button>
              </div>
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`press shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-surface"
              }`}
            >
              🍽️ All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`press shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === cat.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-surface"
                }`}
              >
                {cat.emoji} {cat.label}
              </button>
            ))}
          </div>
        </section>

        {/* Loading State */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="mt-3 text-sm text-muted-foreground">Loading inventory...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          /* Empty State */
          <div className="mt-8 rounded-3xl border border-dashed border-border p-12 text-center surface-card">
            <Package className="mx-auto size-12 text-muted-foreground/60" />
            <h3 className="mt-4 text-base font-semibold">No menu items found</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your search query, filters, or add a new dish.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="press mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
            >
              <Plus className="size-4" /> Add Item Now
            </button>
          </div>
        ) : (
          /* Items Grid */
          <div className="mt-6 grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredItems.map((item) => {
              const inStock = item.isAvailable !== false;

              return (
                <article
                  key={item.id}
                  className={`surface-card group relative overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] flex flex-col justify-between ${
                    !inStock ? "opacity-75 grayscale-[25%]" : ""
                  }`}
                >
                  <div>
                    {/* Image & Quick Badges */}
                    <div className="relative aspect-[16/10] overflow-hidden bg-surface">
                      <img
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-[var(--shadow-soft)] ${
                            inStock
                              ? "bg-success text-success-foreground"
                              : "bg-destructive text-destructive-foreground"
                          }`}
                        >
                          {inStock ? "● In Stock" : "✕ Out of Stock"}
                        </span>
                        {item.popular && (
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                            Popular
                          </span>
                        )}
                        {item.chefSpecial && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                            Chef
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Content Details */}
                    <div className="p-4 pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <VegDot veg={item.veg} />
                          <h3 className="font-semibold text-foreground text-sm line-clamp-1">{item.name}</h3>
                        </div>
                        <span className="shrink-0 font-bold text-foreground text-sm">{inr(item.price)}</span>
                      </div>

                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>

                      <div className="mt-3 flex items-center gap-3 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" /> {item.prepTime || 15} min
                        </span>
                        <span className="capitalize bg-surface px-2 py-0.5 rounded border border-border">
                          {item.category}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Stock Toggle & Management Controls */}
                  <div className="p-4 pt-3 border-t border-border mt-3 flex flex-col gap-2">
                    {/* Primary Stock Toggle Switch */}
                    <button
                      type="button"
                      onClick={() => handleToggleStock(item)}
                      className={`press w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                        inStock
                          ? "bg-success/10 text-success hover:bg-success/20 border border-success/30"
                          : "bg-destructive/10 text-destructive hover:bg-destructive/20 border border-destructive/30"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {inStock ? (
                          <CheckCircle2 className="size-4" />
                        ) : (
                          <XCircle className="size-4" />
                        )}
                        {inStock ? "Active (In Stock)" : "Inactive (Out of Stock)"}
                      </span>
                      <span className="text-[10px] uppercase font-bold underline">
                        Click to change
                      </span>
                    </button>

                    {/* Edit & Delete Action Buttons */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="press inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card py-1.5 text-xs font-semibold text-foreground hover:bg-surface transition-colors"
                      >
                        <Edit3 className="size-3.5 text-muted-foreground" /> Edit
                      </button>

                      {deleteConfirmId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => handleDeleteItem(item.id)}
                            className="press flex-1 inline-flex items-center justify-center rounded-lg bg-destructive py-1.5 text-[11px] font-bold text-destructive-foreground hover:opacity-90"
                          >
                            {deleting ? <Loader2 className="size-3 animate-spin" /> : "Confirm"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="press rounded-lg border border-border bg-card px-2 py-1.5 text-[11px] font-semibold text-muted-foreground"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(item.id)}
                          className="press inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 hover:border-destructive/30 transition-colors"
                        >
                          <Trash2 className="size-3.5" /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Add / Edit Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-[var(--animate-fade-up)]">
            <div className="relative w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-4 border-b border-border">
                <h2 className="text-xl font-bold">
                  {editingItem ? "Edit Menu Item" : "Add New Menu Item"}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="press rounded-full p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground"
                >
                  <X className="size-5" />
                </button>
              </div>

              <form onSubmit={handleSaveItem} className="mt-5 space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Royal Mutton Biryani"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Price & Category */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Price (₹ INR) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="1"
                      placeholder="e.g. 350"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Category *
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary capitalize"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.emoji} {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Veg / Non-Veg & Prep Time */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Dietary Type
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormVeg(true)}
                        className={`rounded-xl border py-2 text-xs font-semibold transition-colors ${
                          formVeg
                            ? "border-success bg-success/15 text-success"
                            : "border-border bg-surface text-muted-foreground"
                        }`}
                      >
                        🟢 Veg
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormVeg(false)}
                        className={`rounded-xl border py-2 text-xs font-semibold transition-colors ${
                          !formVeg
                            ? "border-destructive bg-destructive/15 text-destructive"
                            : "border-border bg-surface text-muted-foreground"
                        }`}
                      >
                        🔴 Non-veg
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Prep Time (Mins)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="120"
                      value={formPrepTime}
                      onChange={(e) => setFormPrepTime(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>

                {/* Rating & Review Count */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Rating (1.0 - 5.0)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      step="0.1"
                      placeholder="4.8"
                      value={formRating}
                      onChange={(e) => setFormRating(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Initial Reviews Count
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={formReviews}
                      onChange={(e) => setFormReviews(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Short appetising description..."
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Image URL */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Image URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={formImage}
                    onChange={(e) => setFormImage(e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                  {formImage && (
                    <div className="mt-2 h-24 w-full overflow-hidden rounded-xl bg-surface border border-border">
                      <img
                        src={formImage}
                        alt="Preview"
                        className="size-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80";
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Ingredients */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Ingredients (Comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Aged Basmati Rice, Saffron, Ghee, Whole Spices"
                    value={formIngredients}
                    onChange={(e) => setFormIngredients(e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">Separate each ingredient with a comma</p>
                </div>

                {/* Nutrition Breakdown */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Nutrition & Calories
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <span className="block text-[11px] text-muted-foreground mb-0.5">Calories (kcal)</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="450"
                        value={formCalories}
                        onChange={(e) => setFormCalories(e.target.value)}
                        className="w-full rounded-xl border border-border bg-surface px-2.5 py-2 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted-foreground mb-0.5">Protein (g)</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="18"
                        value={formProtein}
                        onChange={(e) => setFormProtein(e.target.value)}
                        className="w-full rounded-xl border border-border bg-surface px-2.5 py-2 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted-foreground mb-0.5">Carbs (g)</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="50"
                        value={formCarbs}
                        onChange={(e) => setFormCarbs(e.target.value)}
                        className="w-full rounded-xl border border-border bg-surface px-2.5 py-2 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted-foreground mb-0.5">Fat (g)</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="12"
                        value={formFat}
                        onChange={(e) => setFormFat(e.target.value)}
                        className="w-full rounded-xl border border-border bg-surface px-2.5 py-2 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  </div>
                </div>

                {/* Customisations / Addons */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Customisations & Addons
                    </label>
                    <button
                      type="button"
                      onClick={() => setFormAddons([...formAddons, { name: "", price: 0 }])}
                      className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                    >
                      <Plus className="size-3" /> Add Option
                    </button>
                  </div>
                  <div className="space-y-2">
                    {formAddons.map((addon, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Option name (e.g. Extra Cheese)"
                          value={addon.name}
                          onChange={(e) => {
                            const updated = [...formAddons];
                            updated[idx].name = e.target.value;
                            setFormAddons(updated);
                          }}
                          className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        />
                        <div className="relative w-28 shrink-0">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">₹</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={addon.price}
                            onChange={(e) => {
                              const updated = [...formAddons];
                              updated[idx].price = Number(e.target.value) || 0;
                              setFormAddons(updated);
                            }}
                            className="w-full rounded-xl border border-border bg-surface pl-6 pr-2.5 py-2 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormAddons(formAddons.filter((_, i) => i !== idx))}
                          className="press grid size-8 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors"
                          title="Remove option"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                    {formAddons.length === 0 && (
                      <p className="text-xs text-muted-foreground italic bg-surface p-2.5 rounded-xl border border-border">
                        No customizations added yet. Click &quot;+ Add Option&quot; to add options like Extra Cheese or Spiciness level.
                      </p>
                    )}
                  </div>
                </div>

                {/* Badges & Stock Status Toggles */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formInStock}
                      onChange={(e) => setFormInStock(e.target.checked)}
                      className="size-4 rounded accent-primary"
                    />
                    <span className="text-sm font-medium">
                      In Stock / Active for ordering
                    </span>
                  </label>

                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPopular}
                        onChange={(e) => setFormPopular(e.target.checked)}
                        className="size-4 rounded accent-primary"
                      />
                      <span className="text-xs text-muted-foreground">Mark as Popular</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formChefSpecial}
                        onChange={(e) => setFormChefSpecial(e.target.checked)}
                        className="size-4 rounded accent-primary"
                      />
                      <span className="text-xs text-muted-foreground">Chef Special</span>
                    </label>
                  </div>
                </div>

                {/* Form Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="press rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:bg-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="press inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:opacity-95 disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="size-4 animate-spin" />}
                    {editingItem ? "Save Changes" : "Create Item"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

