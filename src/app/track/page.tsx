"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChefHat,
  ConciergeBell,
  Heart,
  Loader2,
  MessageSquare,
  Receipt,
  Send,
  Sparkles,
  Star,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import { Suspense, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { CustomerShell } from "@/components/food/CustomerShell";
import { inr, type KitchenStage } from "@/lib/menu-data";
import {
  checkOrderHasReviewed,
  resolveShortOrderCode,
  submitOrderReview,
  subscribeToOrder,
} from "@/lib/services/orders";
import { fetchRestaurantInfo, type RestaurantInfo } from "@/lib/services/restaurant";
import { supabase } from "@/lib/supabase";

/* ── Stages must match what the KDS uses ── */
const stages: { key: KitchenStage; label: string; detail: string; icon: typeof Receipt }[] = [
  { key: "received", label: "Received", detail: "Kitchen accepted your order", icon: Receipt },
  { key: "preparing", label: "Preparing", detail: "Chef is prepping your dishes", icon: ChefHat },
  { key: "ready", label: "Ready", detail: "Plated and ready to leave the pass", icon: ConciergeBell },
  { key: "served", label: "Served", detail: "Enjoy your meal!", icon: Check },
];

const stageIndexMap: Record<string, number> = {};
stages.forEach((s, i) => {
  stageIndexMap[s.key] = i;
});

interface OrderItem {
  name: string;
  qty: number;
  price: number;
  options?: string[];
}

interface OrderSnapshot {
  id: string;
  tableNumber: string;
  stage: KitchenStage;
  items: OrderItem[];
  grandTotal: number;
  paymentMethod: string;
  paymentStatus: string;
  utr?: string | null;
  vpa?: string | null;
  capturedAt?: string | null;
}

/** Fetch the current order from the database by orderId (supports #ABCDEF short format) */
async function fetchOrderSnapshot(orderId: string): Promise<OrderSnapshot | null> {
  try {
    const cleanId = orderId.replace("#", "").toLowerCase();

    const resolvedId = await resolveShortOrderCode(cleanId);
    if (!resolvedId) return null;

    const { data: order, error } = await (supabase.from("orders") as any)
      .select(`
        id,
        table_number,
        kitchen_stage,
        grand_total,
        payment_method,
        payment_status,
        order_items (
          item_title,
          quantity,
          unit_price,
          options_price,
          selected_options
        ),
        payments (
          utr,
          vpa,
          captured_at,
          metadata
        )
      `)
      .eq("id", resolvedId)
      .maybeSingle();

    if (error || !order) return null;

    const pRow = Array.isArray(order.payments) ? order.payments[0] : order.payments;
    const meta = pRow?.metadata || {};

    return {
      id: order.id,
      tableNumber: order.table_number,
      stage: order.kitchen_stage as KitchenStage,
      items: (order.order_items || []).map((i: any) => ({
        name: i.item_title,
        qty: i.quantity,
        price: (Number(i.unit_price) + Number(i.options_price || 0)) * i.quantity,
        options: i.selected_options || [],
      })),
      grandTotal: Number(order.grand_total),
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status || "pending",
      utr: pRow?.utr || meta.utr || meta.acquirer_data?.rrn || null,
      vpa: pRow?.vpa || meta.vpa || null,
      capturedAt: pRow?.captured_at
        ? new Date(pRow.captured_at).toLocaleString("en-IN", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })
        : null,
    };
  } catch {
    return null;
  }
}

function TrackContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId") || "";

  const [step, setStep] = useState(0);
  const [order, setOrder] = useState<OrderSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState<RestaurantInfo>({
    name: "",
    tagline: "",
    address: "",
    table: "",
    rating: 0,
    reviews: 0,
  });

  // Review & Feedback State
  const [hasReviewed, setHasReviewed] = useState(false);
  const [checkingReview, setCheckingReview] = useState(false);
  const [overallRating, setOverallRating] = useState(5);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [itemRatings, setItemRatings] = useState<Record<string, number>>({});
  const [reviewComments, setReviewComments] = useState("");
  const [reviewerName, setReviewerName] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  // Quick feedback tags
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const feedbackTags = [
    "Delicious Food 😋",
    "Fast Service ⚡",
    "Perfect Temperature ♨️",
    "Generous Portions 🍽️",
    "Courteous Staff 💖",
    "Great Ambience ✨",
  ];

  // ── 1. Load restaurant info & user ──
  useEffect(() => {
    fetchRestaurantInfo().then((res) => setRestaurant(res));
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) {
        setReviewerName(
          data.user.user_metadata?.name ||
          data.user.user_metadata?.full_name ||
          data.user.email?.split("@")[0] ||
          ""
        );
      }
    });
  }, []);

  // ── 2. Fetch current order state from DB ──
  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }

    fetchOrderSnapshot(orderId).then((snap) => {
      if (snap) {
        setOrder(snap);
        const idx = stageIndexMap[snap.stage];
        if (idx !== undefined) setStep(idx);

        // Pre-fill item ratings
        const initialItemRatings: Record<string, number> = {};
        snap.items.forEach((item) => {
          initialItemRatings[item.name] = 5;
        });
        setItemRatings(initialItemRatings);

        // Check if already reviewed
        if (snap.stage === "served") {
          setCheckingReview(true);
          checkOrderHasReviewed(orderId).then((reviewed) => {
            setHasReviewed(reviewed);
            setCheckingReview(false);
          });
        }
      }
      setLoading(false);
    });
  }, [orderId]);

  // ── 3. Subscribe to Supabase Realtime for live kitchen updates ──
  useEffect(() => {
    if (!orderId) return;

    const cleanup = subscribeToOrder(orderId, (newStage: KitchenStage) => {
      const idx = stageIndexMap[newStage];
      if (idx !== undefined) {
        setStep(idx);
        setOrder((prev) => (prev ? { ...prev, stage: newStage } : prev));
        const stageObj = stages[idx];
        if (stageObj) {
          toast.success(stageObj.label, { description: stageObj.detail });
        }

        // When status becomes "served", verify review state
        if (newStage === "served") {
          checkOrderHasReviewed(orderId).then((reviewed) => {
            setHasReviewed(reviewed);
          });
        }
      }
    });
    return cleanup;
  }, [orderId]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const setItemRating = (itemName: string, rating: number) => {
    setItemRatings((prev) => ({ ...prev, [itemName]: rating }));
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;

    setSubmittingReview(true);
    try {
      // Build rich review summary text including per-item scores and tags
      const itemScores = Object.entries(itemRatings)
        .map(([name, score]) => `${name}: ${score}★`)
        .join(", ");

      const tagsText = selectedTags.length > 0 ? `[Highlights: ${selectedTags.join(", ")}] ` : "";
      const customComment = reviewComments.trim() ? reviewComments.trim() : "Great dining experience!";
      const fullReviewText = `${tagsText}${customComment}${itemScores ? ` (Dish Ratings: ${itemScores})` : ""}`;

      const res = await submitOrderReview({
        orderId: order.id,
        customerName: reviewerName.trim() || `Table ${order.tableNumber} Diner`,
        rating: overallRating,
        foodQualityRating: foodRating,
        serviceRating: serviceRating,
        text: fullReviewText,
      });

      if (!res.success) {
        throw new Error(res.error || "Failed to submit feedback");
      }

      toast.success("Thank you for your feedback! ⭐", {
        description: "Your review has been shared with our kitchen team.",
      });
      setReviewSubmitted(true);
      setHasReviewed(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error submitting review";
      toast.error(msg);
    } finally {
      setSubmittingReview(false);
    }
  };

  const isServed = order?.stage === "served";
  const progress = stages.length > 1 ? (step / (stages.length - 1)) * 100 : 0;
  const tableNumber = order?.tableNumber || restaurant.table || "—";

  if (loading) {
    return (
      <CustomerShell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      </CustomerShell>
    );
  }

  if (!orderId || !order) {
    return (
      <CustomerShell>
        <div className="mx-auto max-w-2xl px-4 pt-16 text-center">
          <XCircle className="mx-auto size-12 text-muted-foreground" />
          <h1 className="mt-4 text-xl font-bold">Order not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We couldn&apos;t find an order with ID &quot;{orderId}&quot;. It may have expired or the link is incorrect.
          </p>
          <Link
            href="/menu"
            className="press mt-6 inline-flex items-center justify-center rounded-full bg-primary px-8 py-3 text-sm font-semibold text-primary-foreground"
          >
            Browse menu
          </Link>
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 pt-8 pb-16">
        {/* Header */}
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Order #{orderId.replace("#","").slice(0,8).toUpperCase()}
        </p>
        <h1 className="mt-1 text-2xl font-bold">
          {order.paymentStatus !== "paid"
            ? (order.paymentStatus === "failed" ? "Payment failed" : "Awaiting payment")
            : isServed
              ? "Served — Enjoy your meal! 🎉"
              : "Your food is on its way"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Table {tableNumber} · {restaurant.name || "our restaurant"} ·{" "}
          {order.paymentStatus !== "paid"
            ? "Not sent to kitchen yet"
            : "Live updates from kitchen"}
        </p>

        {order.paymentStatus !== "paid" ? (
          <div className="surface-card mt-6 space-y-4 p-5">
            <p className="text-sm font-semibold">{order.paymentStatus === "failed" ? "Checkout closed" : "Payment not completed yet"}</p>
            <p className="text-xs text-muted-foreground">
              {order.paymentStatus === "failed"
                ? "Your order was not sent to the kitchen. Check your bank before paying again."
                : "Your order will be sent to the kitchen when payment is confirmed."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/orders/${encodeURIComponent(orderId)}`}
                className="press rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground"
              >
                Check Payment Status
              </Link>
              <Link
                href="/menu"
                className="press rounded-full border border-border bg-card px-5 py-2.5 text-xs font-semibold"
              >
                Back to Menu
              </Link>
            </div>
          </div>
        ) : (
          /* ── Progress bar ── */
          <div className="surface-card mt-6 p-5">
            <div className="h-2 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full gradient-warm transition-all duration-700 ease-out"
                style={{ width: `${Math.max(progress, 6)}%` }}
              />
            </div>

            {/* ── Stage timeline ── */}
            <ol className="mt-6 space-y-5">
              {stages.map((s, i) => {
                const done = i <= step;
                const active = i === step;
                return (
                  <li key={s.key} className="flex items-start gap-4">
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-2xl transition-all duration-300 ${done ? "gradient-warm text-primary-foreground shadow-warm" : "bg-surface text-muted-foreground"
                        } ${active ? "scale-110" : ""}`}
                    >
                      <s.icon className="size-5" />
                    </span>
                    <div className="pt-1">
                      <p className={`text-sm font-semibold ${done ? "" : "text-muted-foreground"}`}>{s.label}</p>
                      <p className="text-xs text-muted-foreground">{s.detail}</p>
                    </div>
                    {active && !isServed && (
                      <span className="ml-auto flex items-center gap-1.5 self-center rounded-full bg-surface-warm px-3 py-1 text-[11px] font-semibold text-primary">
                        <span className="relative flex size-2">
                          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                          <span className="relative inline-flex size-2 rounded-full bg-primary" />
                        </span>
                        Live
                      </span>
                    )}
                    {((done && i < step) || (active && isServed)) && (
                      <Check className="ml-auto size-4 shrink-0 self-center text-success" />
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* ── CONDITIONAL FEEDBACK SECTION (APPEARS ONLY AFTER SERVED) ── */}
        {isServed && (
          <section className="mt-6 animate-[var(--animate-fade-up)]">
            {hasReviewed || reviewSubmitted ? (
              /* Already Reviewed State */
              <div className="surface-card p-6 text-center border-2 border-success/30 bg-success/5">
                <div className="mx-auto grid size-14 place-items-center rounded-full bg-success/20 text-success">
                  <CheckCircle2 className="size-8" />
                </div>
                <h2 className="mt-4 text-xl font-bold">Feedback Received!</h2>
                <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                  Thank you for dining at {restaurant.name || "our restaurant"}! Your review helps our chefs and team continually improve.
                </p>
                <div className="mt-5 flex items-center justify-center gap-3">
                  <Link
                    href={`/orders/${encodeURIComponent(orderId)}`}
                    className="press inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-5 py-2.5 text-xs font-semibold hover:bg-surface"
                  >
                    <Receipt className="size-3.5" /> View Receipt
                  </Link>
                  <Link
                    href="/menu"
                    className="press inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-95"
                  >
                    Order More Dishes
                  </Link>
                </div>
              </div>
            ) : (
              /* Interactive Review & Feedback Form */
              <div className="surface-card p-6 sm:p-7 border-2 border-primary/20 shadow-[var(--shadow-lift)]">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                    <Sparkles className="size-6" />
                  </span>
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">How was your dining experience?</h2>
                    <p className="text-xs text-muted-foreground">
                      Your meal is served! Please rate the dishes and let our chefs know how we did.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubmitFeedback} className="mt-6 space-y-6">
                  {/* Overall Star Rating */}
                  <div className="rounded-2xl bg-surface p-4 text-center">
                    <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                      Overall Experience
                    </label>
                    <div className="flex justify-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setOverallRating(star)}
                          className="press p-1 hover:scale-125 transition-transform"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`size-8 transition-colors ${star <= overallRating ? "fill-accent text-accent" : "text-border"
                              }`}
                          />
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs font-semibold text-primary">
                      {overallRating === 5
                        ? "⭐⭐⭐⭐⭐ Exceptional!"
                        : overallRating === 4
                          ? "⭐⭐⭐⭐ Really Good"
                          : overallRating === 3
                            ? "⭐⭐⭐ Average"
                            : "Needs Improvement"}
                    </p>
                  </div>

                  {/* Item-by-Item Ratings */}
                  <div>
                    <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
                      <ChefHat className="size-4 text-primary" /> Rate the items you ordered:
                    </h3>
                    <div className="space-y-3">
                      {order.items.map((item, idx) => {
                        const score = itemRatings[item.name] || 5;
                        return (
                          <div
                            key={idx}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3.5"
                          >
                            <div>
                              <p className="text-sm font-semibold text-foreground">
                                {item.name} <span className="text-xs text-muted-foreground font-normal">×{item.qty}</span>
                              </p>
                              {item.options && item.options.length > 0 && (
                                <p className="text-[11px] text-muted-foreground">{item.options.join(", ")}</p>
                              )}
                            </div>

                            {/* Stars for this item */}
                            <div className="flex items-center gap-1 self-start sm:self-auto">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => setItemRating(item.name, star)}
                                  className="press p-0.5 hover:scale-110 transition-transform"
                                  aria-label={`Rate ${item.name} ${star} stars`}
                                >
                                  <Star
                                    className={`size-5 transition-colors ${star <= score ? "fill-accent text-accent" : "text-border"
                                      }`}
                                  />
                                </button>
                              ))}
                              <span className="ml-1 text-xs font-bold w-4 text-center">{score}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Food Quality & Service Ratings */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-2xl border border-border bg-card p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">Food Taste & Quality</span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setFoodRating(s)}
                              className="press"
                            >
                              <Star
                                className={`size-4 ${s <= foodRating ? "fill-accent text-accent" : "text-border"
                                  }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">Service & Ambience</span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setServiceRating(s)}
                              className="press"
                            >
                              <Star
                                className={`size-4 ${s <= serviceRating ? "fill-accent text-accent" : "text-border"
                                  }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Compliment / Tag Chips */}
                  <div>
                    <label className="block text-xs font-semibold text-muted-foreground mb-2">
                      Quick Highlights (Tap to select)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {feedbackTags.map((tag) => {
                        const selected = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            className={`press rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${selected
                              ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                              : "bg-surface border border-border text-muted-foreground hover:bg-card"
                              }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Feedback Comments Box */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                      Comments & Suggestions
                    </label>
                    <textarea
                      rows={3}
                      placeholder="What did you like the most? Any suggestions for our kitchen or service team?"
                      value={reviewComments}
                      onChange={(e) => setReviewComments(e.target.value)}
                      className="w-full rounded-2xl border border-border bg-surface p-3.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors resize-none"
                    />
                  </div>

                  {/* Diner Name (Optional) */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Your Name (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder={`e.g. Table ${order.tableNumber} Guest`}
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="press w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] hover:opacity-95 transition-all disabled:opacity-50"
                  >
                    {submittingReview ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                    {submittingReview ? "Submitting Review..." : "Submit Dining Feedback ✨"}
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* ── Order summary card ── */}
        <div className="surface-card mt-6 p-5">
          <h2 className="text-sm font-semibold">Order Summary</h2>
          <ul className="mt-3 divide-y divide-border">
            {order.items.map((item, i) => (
              <li key={i} className="py-2.5 text-sm border-b border-border/50 last:border-b-0">
                <div className="flex items-center justify-between">
                  <span>
                    <span className="font-medium">{item.name}</span>
                    <span className="ml-1.5 text-muted-foreground">×{item.qty}</span>
                  </span>
                  <span className="font-semibold">{inr(item.price)}</span>
                </div>
                {item.options && item.options.length > 0 && (
                  <p className="mt-0.5 text-xs text-muted-foreground pl-2 border-l-2 border-primary/30">
                    {item.options.join(" · ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            <span className="text-sm font-semibold">Total</span>
            <span className="text-base font-bold">{inr(order.grandTotal)}</span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground capitalize">
            Payment: {order.paymentMethod === "counter" ? "Pay at counter" : order.paymentMethod} ·{" "}
            <span className="font-semibold text-foreground">{order.paymentStatus}</span>
            {order.capturedAt ? ` · Paid ${order.capturedAt}` : ""}
          </p>
          {(order.vpa || order.utr) && (
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {order.vpa ? `VPA: ${order.vpa}` : ""}
              {order.vpa && order.utr ? " · " : ""}
              {order.utr ? `UTR: ${order.utr}` : ""}
            </p>
          )}
        </div>

        {/* ── Actions ── */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Link
            href={`/orders/${encodeURIComponent(orderId)}`}
            className="press flex items-center justify-center gap-1.5 rounded-full border border-border bg-card py-3 text-xs font-semibold hover:bg-surface"
          >
            <Receipt className="size-3.5" /> View Receipt
          </Link>
          <Link
            href="/menu"
            className="press flex items-center justify-center rounded-full border border-border bg-card py-3 text-xs font-semibold hover:bg-surface"
          >
            Order more dishes
          </Link>
        </div>
      </div>
    </CustomerShell>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      }
    >
      <TrackContent />
    </Suspense>
  );
}

