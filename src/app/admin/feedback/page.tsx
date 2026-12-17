"use client";
import {StaffMenu,useStaff} from "@/components/Access";

import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  ChefHat,
  ChevronDown,
  Download,
  Filter,
  HeartHandshake,
  LayoutGrid,
  Loader2,
  MessageSquare,
  MessageSquareHeart,
  Package,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  ThumbsUp,
  TrendingUp,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { inr } from "@/lib/menu-data";
import {
  fetchAdminFeedbacks,
  subscribeToReviews,
  type AdminFeedbackItem,
} from "@/lib/services/restaurant";

type StarFilter = "all" | "5" | "4" | "3" | "low";
type SortOption = "newest" | "highest" | "lowest";

export default function AdminFeedbackPage() {
  const staff=useStaff();
  const [feedbacks, setFeedbacks] = useState<AdminFeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [starFilter, setStarFilter] = useState<StarFilter>("all");
  const [tableFilter, setTableFilter] = useState<string>("all");
  const [sortOption, setSortOption] = useState<SortOption>("newest");
  const [acknowledgedIds, setAcknowledgedIds] = useState<Set<string>>(new Set());

  // Load reviews from Supabase
  const loadFeedbacks = useCallback(async (showToast = false) => {
    try {
      const data = await fetchAdminFeedbacks();
      setFeedbacks(data);
      if (showToast) {
        toast.success("Feedbacks refreshed", {
          description: `Loaded ${data.length} guest reviews.`,
        });
      }
    } catch (err) {
      console.error("Failed to load feedbacks:", err);
      toast.error("Failed to load feedbacks");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeedbacks();
    const unsubscribe = subscribeToReviews(() => {
      loadFeedbacks();
      toast.info("New guest review received!", {
        description: "Review feed updated live.",
      });
    });
    return () => {
      unsubscribe();
    };
  }, [loadFeedbacks]);

  // Aggregate Metrics
  const stats = useMemo(() => {
    if (feedbacks.length === 0) {
      return {
        total: 0,
        avgOverall: 0,
        avgFood: 0,
        avgService: 0,
        distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        positivePct: 0,
      };
    }

    let sumOverall = 0;
    let sumFood = 0;
    let sumService = 0;
    const distribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let positiveCount = 0;

    feedbacks.forEach((f) => {
      const rating = Math.min(5, Math.max(1, Math.round(f.rating)));
      sumOverall += f.rating;
      sumFood += f.foodQualityRating;
      sumService += f.serviceRating;
      distribution[rating] = (distribution[rating] || 0) + 1;
      if (rating >= 4) positiveCount++;
    });

    const total = feedbacks.length;
    return {
      total,
      avgOverall: Number((sumOverall / total).toFixed(1)),
      avgFood: Number((sumFood / total).toFixed(1)),
      avgService: Number((sumService / total).toFixed(1)),
      distribution,
      positivePct: Math.round((positiveCount / total) * 100),
    };
  }, [feedbacks]);

  // Distinct tables with reviews
  const availableTables = useMemo(() => {
    const set = new Set<string>();
    feedbacks.forEach((f) => {
      if (f.tableNumber) set.add(f.tableNumber);
    });
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a, 10);
      const numB = parseInt(b, 10);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });
  }, [feedbacks]);

  // Filter & Sort Logic
  const filteredFeedbacks = useMemo(() => {
    return feedbacks
      .filter((item) => {
        // Star filter
        const rounded = Math.round(item.rating);
        if (starFilter === "5" && rounded !== 5) return false;
        if (starFilter === "4" && rounded !== 4) return false;
        if (starFilter === "3" && rounded !== 3) return false;
        if (starFilter === "low" && rounded > 2) return false;

        // Table filter
        if (tableFilter !== "all" && item.tableNumber !== tableFilter) return false;

        // Search Query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = item.customerName.toLowerCase().includes(q);
          const matchText = item.text.toLowerCase().includes(q);
          const matchTable = item.tableNumber?.toLowerCase().includes(q);
          const matchOrder = item.formattedOrderId?.toLowerCase().includes(q);
          const matchDishes = item.orderItems?.some((oi) =>
            oi.name.toLowerCase().includes(q)
          );
          if (!matchName && !matchText && !matchTable && !matchOrder && !matchDishes) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortOption === "newest") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortOption === "highest") {
          return b.rating - a.rating;
        }
        if (sortOption === "lowest") {
          return a.rating - b.rating;
        }
        return 0;
      });
  }, [feedbacks, starFilter, tableFilter, searchQuery, sortOption]);

  const toggleAcknowledge = (id: string) => {
    setAcknowledgedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        toast.info("Review marked as unread");
      } else {
        next.add(id);
        toast.success("Review acknowledged");
      }
      return next;
    });
  };

  const handleExportCSV = () => {
    if (filteredFeedbacks.length === 0) {
      toast.error("No reviews to export");
      return;
    }

    const headers = [
      "Review ID",
      "Customer",
      "Table",
      "Order ID",
      "Rating",
      "Food Rating",
      "Service Rating",
      "Bill Total",
      "Created At",
      "Comment",
    ];

    const rows = filteredFeedbacks.map((f) => [
      `"${f.id}"`,
      `"${f.customerName.replace(/"/g, '""')}"`,
      `"${f.tableNumber || "N/A"}"`,
      `"${f.formattedOrderId || "N/A"}"`,
      f.rating,
      f.foodQualityRating,
      f.serviceRating,
      f.grandTotal || 0,
      `"${f.createdAt}"`,
      `"${(f.text || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `guest_reviews_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV exported successfully");
  };

  return (
    <main className="min-h-screen bg-background px-4 py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Top Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-6">
          <div className="flex items-center gap-3">
            {staff.admin && (<Link
              href="/admin"
              className="press grid size-10 place-items-center rounded-2xl border border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
              title="Back to Admin Dashboard"
            >
              <ArrowLeft className="size-5" />
            </Link>)}
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Restaurant OS · Admin
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
                Guest Feedback & Reviews
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StaffMenu/>
            <button
              onClick={() => loadFeedbacks(true)}
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
              title="Refresh reviews"
            >
              <RefreshCw className="size-4" /> Refresh
            </button>
            <button
              onClick={handleExportCSV}
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
              title="Export to CSV"
            >
              <Download className="size-4" /> Export CSV
            </button>
            <Link
              href="/admin/tables"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <LayoutGrid className="size-4" /> Tables
            </Link>
            <Link
              href="/admin/stock"
              className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-xs sm:text-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <Package className="size-4" /> Stock
            </Link>
            {staff.kitchen && (<Link
              href="/kds"
              className="press inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-xs sm:text-sm font-semibold text-background hover:opacity-90 transition-opacity"
            >
              <ChefHat className="size-4" /> Kitchen
            </Link>)}
          </div>
        </header>

        {/* Analytics & Overview Cards */}
        <section className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Overall Average */}
          <div className="surface-card p-5 relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Overall Rating
              </span>
              <span className="grid size-9 place-items-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Star className="size-5 fill-amber-500 text-amber-500" />
              </span>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight">
                  {stats.avgOverall.toFixed(1)}
                </span>
                <span className="text-sm font-medium text-muted-foreground">/ 5.0</span>
              </div>
              <div className="mt-1 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`size-3.5 ${
                      star <= Math.round(stats.avgOverall)
                        ? "fill-amber-400 text-amber-400"
                        : "text-muted-foreground/30"
                    }`}
                  />
                ))}
                <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                  ({stats.total} {stats.total === 1 ? "review" : "reviews"})
                </span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-border/60 text-xs text-muted-foreground flex items-center justify-between">
              <span>Customer Satisfaction</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {stats.positivePct}% Positive
              </span>
            </div>
          </div>

          {/* Card 2: Food Quality */}
          <div className="surface-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Food Quality
              </span>
              <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                <UtensilsCrossed className="size-5" />
              </span>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight">
                  {stats.avgFood.toFixed(1)}
                </span>
                <span className="text-sm font-medium text-muted-foreground">/ 5.0</span>
              </div>
              <div className="mt-1 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`size-3.5 ${
                      star <= Math.round(stats.avgFood)
                        ? "fill-primary text-primary"
                        : "text-muted-foreground/30"
                    }`}
                  />
                ))}
                <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                  Taste & Preparation
                </span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-border/60 text-xs text-muted-foreground flex items-center justify-between">
              <span>Benchmark target</span>
              <span className="font-semibold text-primary">4.5+ Goal met</span>
            </div>
          </div>

          {/* Card 3: Service Quality */}
          <div className="surface-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Hospitality & Service
              </span>
              <span className="grid size-9 place-items-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <HeartHandshake className="size-5" />
              </span>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight">
                  {stats.avgService.toFixed(1)}
                </span>
                <span className="text-sm font-medium text-muted-foreground">/ 5.0</span>
              </div>
              <div className="mt-1 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`size-3.5 ${
                      star <= Math.round(stats.avgService)
                        ? "fill-indigo-500 text-indigo-500"
                        : "text-muted-foreground/30"
                    }`}
                  />
                ))}
                <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                  Speed & Staff Care
                </span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-border/60 text-xs text-muted-foreground flex items-center justify-between">
              <span>Staff Performance</span>
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                Active Shifts
              </span>
            </div>
          </div>

          {/* Card 4: Star Breakdown Bar */}
          <div className="surface-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Rating Distribution
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                Click to filter
              </span>
            </div>
            <div className="space-y-1.5 text-xs">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = stats.distribution[star] || 0;
                const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                const isSelected =
                  (starFilter === "5" && star === 5) ||
                  (starFilter === "4" && star === 4) ||
                  (starFilter === "3" && star === 3) ||
                  (starFilter === "low" && star <= 2);

                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => {
                      if (star === 5) setStarFilter(starFilter === "5" ? "all" : "5");
                      else if (star === 4) setStarFilter(starFilter === "4" ? "all" : "4");
                      else if (star === 3) setStarFilter(starFilter === "3" ? "all" : "3");
                      else setStarFilter(starFilter === "low" ? "all" : "low");
                    }}
                    className={`w-full flex items-center gap-2 group hover:bg-muted/40 p-1 rounded transition-colors text-left ${
                      isSelected ? "bg-primary/10 font-bold" : ""
                    }`}
                  >
                    <span className="w-5 text-right font-semibold flex items-center justify-end gap-0.5">
                      {star} <Star className="size-2.5 fill-current text-amber-500 inline" />
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-[11px] text-muted-foreground">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Filter and Search Bar */}
        <div className="mt-8 surface-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by diner, review text, dish, table..."
              className="w-full rounded-xl border border-border bg-background pl-10 pr-8 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Star Filters */}
            <div className="inline-flex items-center rounded-xl border border-border bg-background p-1 text-xs">
              <button
                type="button"
                onClick={() => setStarFilter("all")}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  starFilter === "all"
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All ({feedbacks.length})
              </button>
              <button
                type="button"
                onClick={() => setStarFilter("5")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  starFilter === "5"
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                5★ ({stats.distribution[5] || 0})
              </button>
              <button
                type="button"
                onClick={() => setStarFilter("4")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  starFilter === "4"
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                4★ ({stats.distribution[4] || 0})
              </button>
              <button
                type="button"
                onClick={() => setStarFilter("3")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  starFilter === "3"
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                3★ ({stats.distribution[3] || 0})
              </button>
              <button
                type="button"
                onClick={() => setStarFilter("low")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  starFilter === "low"
                    ? "bg-rose-500 text-white shadow-sm"
                    : "text-rose-500 hover:text-rose-600"
                }`}
              >
                ≤ 2★ ({(stats.distribution[2] || 0) + (stats.distribution[1] || 0)})
              </button>
            </div>

            {/* Table Dropdown Filter */}
            {availableTables.length > 0 && (
              <div className="relative">
                <select
                  value={tableFilter}
                  onChange={(e) => setTableFilter(e.target.value)}
                  className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none pr-8 cursor-pointer"
                >
                  <option value="all">All Tables</option>
                  {availableTables.map((t) => (
                    <option key={t} value={t}>
                      Table {t}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
              </div>
            )}

            {/* Sort Dropdown */}
            <div className="relative">
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none pr-8 cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="highest">Highest Rating</option>
                <option value="lowest">Lowest Rating</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Results Info & Quick Reset */}
        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground px-1">
          <span>
            Showing <strong className="text-foreground">{filteredFeedbacks.length}</strong> of{" "}
            {feedbacks.length} guest reviews
          </span>
          {(searchQuery || starFilter !== "all" || tableFilter !== "all") && (
            <button
              onClick={() => {
                setSearchQuery("");
                setStarFilter("all");
                setTableFilter("all");
              }}
              className="text-primary hover:underline font-medium"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Reviews Feed Section */}
        {loading ? (
          <div className="mt-8 flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="size-8 animate-spin text-primary mb-3" />
            <p className="text-sm font-medium">Loading guest reviews from database...</p>
          </div>
        ) : filteredFeedbacks.length === 0 ? (
          <div className="mt-8 surface-card py-16 px-6 text-center rounded-3xl border border-dashed border-border">
            <div className="mx-auto size-14 rounded-2xl bg-primary/10 text-primary grid place-items-center mb-4">
              <MessageSquare className="size-7" />
            </div>
            <h3 className="text-lg font-bold">No feedback entries found</h3>
            <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
              {feedbacks.length === 0
                ? "Guest feedback submitted from the order tracking page (/track) after an order is served will appear here in real-time."
                : "No reviews match your current search and filter criteria. Try clearing some filters."}
            </p>
            {feedbacks.length === 0 && (
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href="/track"
                  className="press inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90"
                >
                  <Sparkles className="size-4" /> Open Track Page to Test
                </Link>
                {staff.kitchen && (<Link
                  href="/kds"
                  className="press inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-xs font-semibold hover:border-primary/50"
                >
                  <ChefHat className="size-4" /> Go to Kitchen (KDS)
                </Link>)}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFeedbacks.map((item) => (
              <ReviewCard
                key={item.id}
                item={item}
                isAcknowledged={acknowledgedIds.has(item.id)}
                onToggleAcknowledge={() => toggleAcknowledge(item.id)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

// ── Review Card Component ──
function ReviewCard({
  item,
  isAcknowledged,
  onToggleAcknowledge,
}: {
  item: AdminFeedbackItem;
  isAcknowledged: boolean;
  onToggleAcknowledge: () => void;
}) {
  // Extract custom highlights / tags if present: [Highlights: Tag1, Tag2]
  const parsed = useMemo(() => {
    let cleanText = item.text || "";
    const tags: string[] = [];
    const dishScores: string[] = [];

    const highlightsMatch = cleanText.match(/\[Highlights:\s*([^\]]+)\]/i);
    if (highlightsMatch) {
      const tagStr = highlightsMatch[1];
      tagStr.split(",").forEach((t) => {
        const trimmed = t.trim();
        if (trimmed) tags.push(trimmed);
      });
      cleanText = cleanText.replace(highlightsMatch[0], "").trim();
    }

    const dishRatingsMatch = cleanText.match(/\(Dish Ratings:\s*([^)]+)\)/i);
    if (dishRatingsMatch) {
      const scoreStr = dishRatingsMatch[1];
      scoreStr.split(",").forEach((ds) => {
        const trimmed = ds.trim();
        if (trimmed) dishScores.push(trimmed);
      });
      cleanText = cleanText.replace(dishRatingsMatch[0], "").trim();
    }

    return {
      comment: cleanText,
      tags,
      dishScores,
    };
  }, [item.text]);

  // Sentiment classification
  const sentiment =
    item.rating >= 4.5
      ? { label: "Excellent", color: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20" }
      : item.rating >= 3.5
      ? { label: "Good Experience", color: "text-blue-600 bg-blue-500/10 border-blue-500/20" }
      : item.rating >= 2.5
      ? { label: "Average", color: "text-amber-600 bg-amber-500/10 border-amber-500/20" }
      : { label: "Needs Attention", color: "text-rose-600 bg-rose-500/10 border-rose-500/20" };

  // Initials for avatar
  const initials = item.customerName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const formattedDate = new Date(item.createdAt).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <article
      className={`surface-card p-5 flex flex-col justify-between transition-all duration-200 hover:shadow-md ${
        isAcknowledged ? "opacity-85 border-border/50 bg-card/60" : "border-border"
      }`}
    >
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary font-bold text-sm grid place-items-center border border-primary/20 shrink-0">
              {initials || "G"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm tracking-tight text-foreground">
                  {item.customerName}
                </h4>
                {item.tableNumber && (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    Table {item.tableNumber}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                <span title={formattedDate}>{item.when}</span>
                {item.formattedOrderId && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-[11px]">{item.formattedOrderId}</span>
                  </>
                )}
                {item.grandTotal && (
                  <>
                    <span>•</span>
                    <span className="font-medium text-foreground">{inr(item.grandTotal)}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Sentiment Badge */}
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${sentiment.color}`}
          >
            {sentiment.label}
          </span>
        </div>

        {/* Rating Breakdown Badges */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {/* Main Stars */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-600 dark:text-amber-400">
            <Star className="size-3.5 fill-amber-500 text-amber-500" />
            <span>{item.rating.toFixed(1)} Overall</span>
          </div>

          {/* Food Quality */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground border border-border">
            <UtensilsCrossed className="size-3 text-primary" />
            <span>Food: <strong className="text-foreground">{item.foodQualityRating}/5</strong></span>
          </div>

          {/* Service Quality */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground border border-border">
            <HeartHandshake className="size-3 text-indigo-500" />
            <span>Service: <strong className="text-foreground">{item.serviceRating}/5</strong></span>
          </div>
        </div>

        {/* Highlight Tags (if any) */}
        {parsed.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {parsed.tags.map((tag, idx) => (
              <span
                key={idx}
                className="inline-flex items-center rounded-md bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-[11px] font-semibold"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Review Comment Text */}
        <div className="mt-3.5">
          {parsed.comment ? (
            <blockquote className="rounded-xl bg-surface/80 p-3.5 text-xs sm:text-sm text-foreground leading-relaxed border-l-2 border-primary italic">
              "{parsed.comment}"
            </blockquote>
          ) : (
            <p className="text-xs text-muted-foreground italic">
              No written comments provided with this rating.
            </p>
          )}
        </div>

        {/* Dish Ratings from text or ordered dishes */}
        {parsed.dishScores.length > 0 && (
          <div className="mt-3 rounded-xl bg-surface p-3 text-xs border border-border/60">
            <p className="font-semibold text-muted-foreground text-[11px] uppercase tracking-wider mb-1.5">
              Specific Dish Ratings
            </p>
            <div className="flex flex-wrap gap-2">
              {parsed.dishScores.map((ds, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 rounded bg-background px-2 py-1 text-[11px] font-medium border border-border"
                >
                  <Star className="size-2.5 fill-amber-400 text-amber-400" /> {ds}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Ordered Items Preview */}
        {item.orderItems && item.orderItems.length > 0 && parsed.dishScores.length === 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground">Ordered:</span>
            {item.orderItems.map((oi, i) => (
              <span
                key={i}
                className="inline-flex items-center rounded bg-muted/60 px-1.5 py-0.5 font-medium"
              >
                {oi.name} ×{oi.qty}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Card Footer: Acknowledge & Quick Details */}
      <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
        <span className="text-[11px] text-muted-foreground">
          {formattedDate}
        </span>
        <button
          onClick={onToggleAcknowledge}
          className={`press inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold text-xs transition-colors ${
            isAcknowledged
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "border border-border text-muted-foreground hover:text-foreground hover:border-primary/50"
          }`}
        >
          {isAcknowledged ? "✓ Acknowledged" : "Mark Acknowledged"}
        </button>
      </div>
    </article>
  );
}

