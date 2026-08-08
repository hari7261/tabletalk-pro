"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Star, MessageSquareText, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { CustomerShell } from "@/components/food/CustomerShell";
import { useAuth } from "@/lib/auth-store";
import { inr } from "@/lib/menu-data";
import { fetchCustomerOrders, submitOrderReview, type CustomerOrderHistoryItem } from "@/lib/services/orders";

export default function OrderDetailPage() {
  const params = useParams();
  const orderId = params.orderId as string;
  const { user } = useAuth();

  const [order, setOrder] = useState<CustomerOrderHistoryItem | null>(null);
  const [loading, setLoading] = useState(true);

  // Review state
  const [rating, setRating] = useState(5);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetchCustomerOrders(user?.id).then((orders) => {
      const match = orders.find(
        (o) => o.id.replace("#", "").toLowerCase() === orderId.toLowerCase() || o.rawId === orderId
      );
      if (match) {
        setOrder(match);
        setSubmitted(match.hasReviewed);
      }
      setLoading(false);
    });
  }, [orderId, user]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) {
      toast.error("Please write a short comment about your experience.");
      return;
    }

    setSubmitting(true);
    const res = await submitOrderReview({
      orderId: order?.id || `#${orderId}`,
      customerId: user?.id,
      customerName: user?.user_metadata?.name || user?.email?.split("@")[0] || "Dine-in Guest",
      rating,
      foodQualityRating: foodRating,
      serviceRating,
      text: reviewText,
    });
    setSubmitting(false);

    if (!res.success) {
      toast.error("Review submission failed", { description: res.error });
      return;
    }

    toast.success("Thank you for your review!");
    setSubmitted(true);
  };

  if (loading) {
    return (
      <CustomerShell>
        <div className="py-12 text-center text-sm text-muted-foreground">Loading order receipt...</div>
      </CustomerShell>
    );
  }

  if (!order) {
    return (
      <CustomerShell>
        <div className="mx-auto max-w-md py-16 text-center">
          <h1 className="text-xl font-bold">Order not found</h1>
          <p className="mt-2 text-xs text-muted-foreground">The requested order receipt does not exist.</p>
          <Link href="/orders" className="press mt-6 inline-flex rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground">
            Back to history
          </Link>
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell>
      <header className="flex items-center gap-3 px-4 pb-2 pt-6">
        <Link href="/orders" aria-label="Back" className="press grid size-10 place-items-center rounded-full bg-card">
          <ChevronLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold">Receipt {order.id}</h1>
          <p className="text-xs text-muted-foreground">Table {order.tableNumber} · {order.createdAt}</p>
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</p>
              <p className="mt-0.5 text-base font-bold capitalize text-primary">{order.kitchenStage}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment</p>
              <p className="mt-0.5 text-base font-bold capitalize">{order.paymentStatus} ({order.paymentMethod})</p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">Order Items</p>
            <p className="text-sm font-medium">{order.itemsSummary}</p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
            <span className="font-semibold">Grand Total</span>
            <span className="text-xl font-bold">{inr(order.grandTotal)}</span>
          </div>
        </div>

        {/* Review Submission Card */}
        <div className="surface-card p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <MessageSquareText className="size-5 text-primary" /> Rate & Review your experience
          </h2>

          {submitted ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-warm p-4 text-sm text-foreground">
              <CheckCircle2 className="size-6 text-success" />
              <div>
                <p className="font-semibold">Review submitted</p>
                <p className="text-xs text-muted-foreground">Thank you! Your feedback helps us maintain top quality.</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Overall Rating</label>
                <div className="mt-1 flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="press p-1 text-accent"
                    >
                      <Star className={`size-7 ${star <= rating ? "fill-accent" : "text-border"}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Food Quality</label>
                  <div className="mt-1 flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFoodRating(star)}
                        className="press p-0.5"
                      >
                        <Star className={`size-5 ${star <= foodRating ? "fill-accent text-accent" : "text-border"}`} />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Service Quality</label>
                  <div className="mt-1 flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setServiceRating(star)}
                        className="press p-0.5"
                      >
                        <Star className={`size-5 ${star <= serviceRating ? "fill-accent text-accent" : "text-border"}`} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Comments / Feedback</label>
                <textarea
                  rows={3}
                  required
                  placeholder="How was the taste, presentation and delivery speed?"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-border bg-card p-3 text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="press flex w-full items-center justify-center rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-lift)] disabled:opacity-50"
              >
                {submitting ? "Submitting review..." : "Submit Review"}
              </button>
            </form>
          )}
        </div>
      </div>
    </CustomerShell>
  );
}
