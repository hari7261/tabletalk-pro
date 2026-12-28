"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ChevronLeft,
  Star,
  MessageSquareText,
  CheckCircle2,
  Printer,
  Receipt,
  Download,
  Share2,
  Clock,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

import { CustomerShell } from "@/components/food/CustomerShell";
import { useAuth } from "@/lib/auth-store";
import { db } from "@/lib/venue";
import { inr } from "@/lib/menu-data";
import {
  fetchOrderReceipt,
  submitOrderReview,
  type DetailedOrderReceipt,
} from "@/lib/services/orders";
import { fetchRestaurantInfo, type RestaurantInfo } from "@/lib/services/restaurant";
import { LottieFlower, LottieBottomLotus } from "@/components/ui/lottie-flower";
import { PageLoader } from "@/components/ui/PageLoader";

// 5-Petal Botanical Saffron / Lotus Crown Flower matching reference image
function LotusFlower({ className = "w-11 h-7 text-[#A37B3E]" }: { className?: string }) {
  return (
    <svg viewBox="-55 -62 110 68" className={className} fill="currentColor">
      {/* Central Tall Petal */}
      <path d="M 0,-58 C 8.5,-42 9.5,-18 0,-2 C -9.5,-18 -8.5,-42 0,-58 Z" />

      {/* Left Mid Petal */}
      <g transform="rotate(-26)">
        <path d="M 0,-53 C 8,-38 9,-16 0,-2 C -9,-16 -8,-38 0,-53 Z" />
      </g>

      {/* Right Mid Petal */}
      <g transform="rotate(26)">
        <path d="M 0,-53 C 8,-38 9,-16 0,-2 C -9,-16 -8,-38 0,-53 Z" />
      </g>

      {/* Left Outer Petal */}
      <g transform="rotate(-52)">
        <path d="M 0,-44 C 7.5,-30 8.5,-14 0,-2 C -8.5,-14 -7.5,-30 0,-44 Z" />
      </g>

      {/* Right Outer Petal */}
      <g transform="rotate(52)">
        <path d="M 0,-44 C 7.5,-30 8.5,-14 0,-2 C -8.5,-14 -7.5,-30 0,-44 Z" />
      </g>

      {/* Calyx stem base bead */}
      <circle cx="0" cy="1.5" r="2.2" />
    </svg>
  );
}

// Authentic Multi-Layer Blooming Royal Lotus Flower Watermark matching reference image
function BottomBloomingLotus({ className = "w-full h-full text-[#9C7942]" }: { className?: string }) {
  // Outer layer grand blooming lotus petals (11 angles)
  const outerAngles = [-75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75];
  // Mid layer blooming petals (10 angles, staggered)
  const midAngles = [-67.5, -52.5, -37.5, -22.5, -7.5, 7.5, 22.5, 37.5, 52.5, 67.5];
  // Inner layer young lotus petals (7 angles)
  const innerAngles = [-54, -36, -18, 0, 18, 36, 54];

  return (
    <svg viewBox="0 0 360 160" className={className} fill="none" stroke="currentColor">
      {/* ── Baseline Stem & Calyx Pad ── */}
      <line x1="15" y1="158" x2="345" y2="158" strokeWidth="1.2" />

      {/* Baseline unfurling lotus leaves / pads */}
      <path
        d="M 180,158 C 130,150 80,155 35,158 C 80,147 130,150 180,158 Z"
        fill="currentColor"
        fillOpacity="0.12"
        strokeWidth="0.8"
      />
      <path
        d="M 180,158 C 230,150 280,155 325,158 C 280,147 230,150 180,158 Z"
        fill="currentColor"
        fillOpacity="0.12"
        strokeWidth="0.8"
      />

      {/* ── Concentric Halo & Garland Arcs ── */}
      <path d="M 30,158 A 150,150 0 0,1 330,158" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.6" />
      <path d="M 50,158 A 130,130 0 0,1 310,158" strokeWidth="0.8" opacity="0.5" />
      <path d="M 85,158 A 95,95 0 0,1 275,158" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />
      <path d="M 115,158 A 65,65 0 0,1 245,158" strokeWidth="1" opacity="0.8" />

      {/* ── Layer 1: Grand Outer Blooming Lotus Petals ── */}
      {outerAngles.map((deg, i) => (
        <g key={`outer-${i}`} transform={`translate(180, 158) rotate(${deg})`}>
          {/* Petal contour with pointed arch tip and gentle belly */}
          <path
            d="M 0,-146 C 17,-122 19,-80 0,-38 C -19,-80 -17,-122 0,-146 Z"
            strokeWidth="1.15"
            fill="currentColor"
            fillOpacity="0.06"
          />
          {/* Central Petal Vein Spine */}
          <line x1="0" y1="-144" x2="0" y2="-45" strokeWidth="0.8" strokeDasharray="2 2" />
          {/* Delicate Petal Droplet Finial */}
          <circle cx="0" cy="-151" r="1.5" fill="currentColor" stroke="none" />
        </g>
      ))}

      {/* ── Layer 2: Mid Blooming Lotus Petals (Staggered) ── */}
      {midAngles.map((deg, i) => (
        <g key={`mid-${i}`} transform={`translate(180, 158) rotate(${deg})`}>
          <path
            d="M 0,-112 C 14,-92 16,-62 0,-26 C -16,-62 -14,-92 0,-112 Z"
            strokeWidth="1.05"
            fill="currentColor"
            fillOpacity="0.09"
          />
          <line x1="0" y1="-110" x2="0" y2="-32" strokeWidth="0.75" />
          <circle cx="0" cy="-116" r="1.2" fill="currentColor" stroke="none" />
        </g>
      ))}

      {/* ── Layer 3: Inner Young Lotus Petals ── */}
      {innerAngles.map((deg, i) => (
        <g key={`inner-${i}`} transform={`translate(180, 158) rotate(${deg})`}>
          <path
            d="M 0,-76 C 12,-60 13,-38 0,-16 C -13,-38 -12,-60 0,-76 Z"
            strokeWidth="1.1"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <line x1="0" y1="-74" x2="0" y2="-20" strokeWidth="0.75" />
        </g>
      ))}

      {/* ── Layer 4: Receptacle / Seed Pod & Calyx Core ── */}
      <path d="M 148,158 A 32,32 0 0,1 212,158" strokeWidth="1.2" />
      <path d="M 158,158 A 22,22 0 0,1 202,158" strokeWidth="0.9" strokeDasharray="2 2" />
      <path d="M 168,158 A 12,12 0 0,1 192,158" fill="currentColor" fillOpacity="0.2" strokeWidth="1" />
      {/* Golden Seed Dots */}
      {[-12, -6, 0, 6, 12].map((offset, i) => (
        <circle key={`seed-${i}`} cx={180 + offset} cy={154} r="1" fill="currentColor" stroke="none" />
      ))}
      <circle cx="180" cy="158" r="3.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function OrderDetailPage() {
  const params = useParams();
  const rawParamId = (params.orderId as string) || "";
  const { user } = useAuth();
  const receiptCardRef = useRef<HTMLDivElement>(null);

  const [order, setOrder] = useState<DetailedOrderReceipt | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [syncingPayment, setSyncingPayment] = useState(false);

  // Review state
  const [rating, setRating] = useState(5);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);



  useEffect(() => {
    if (!rawParamId) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);

    fetchOrderReceipt(rawParamId).then((receipt) => {
      if (!isMounted) return;
      if (receipt) {
        setOrder(receipt);
        fetchRestaurantInfo(receipt.restaurantId).then(info=>{if(isMounted)setRestaurant(info)});
        setSubmitted(receipt.hasReviewed);
      } else {
        setOrder(null);
      }
      setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [rawParamId]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) {
      toast.error("Please write a short comment about your experience.");
      return;
    }

    if (!order) return;

    setSubmitting(true);
    const res = await submitOrderReview({
      orderId: order.rawId,
      customerId: user?.id,
      customerName:
        user?.user_metadata?.name ||
        user?.user_metadata?.full_name ||
        user?.email?.split("@")[0] ||
        "Dine-in Guest",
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

    toast.success("Thank you for your feedback!");
    setSubmitted(true);
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const handleDownloadPdf = async () => {
    if (!receiptCardRef.current || !order) return;

    setDownloadingPdf(true);
    const toastId = toast.loading("Generating your high-definition bill PDF...");

    try {
      const card = receiptCardRef.current;

      // Capture the bill card directly at 3x resolution without artificial window stretch
      const canvas = await html2canvas(card, {
        scale: 3,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#FAF7F2",
        logging: false,
        scrollX: 0,
        scrollY: 0,
      });

      const imgData = canvas.toDataURL("image/png");
      const a4Width = 210;
      const a4Height = 297;

      // Render the card centered with luxury balanced margins (150mm card width on 210mm paper)
      const cardWidthMm = 150;
      const cardHeightMm = (canvas.height * cardWidthMm) / canvas.width;
      const isMultiPageOrLong = cardHeightMm > a4Height - 24;

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: isMultiPageOrLong ? [a4Width, cardHeightMm + 24] : "a4",
      });

      const posX = (a4Width - cardWidthMm) / 2;
      const posY = isMultiPageOrLong ? 12 : Math.max(10, (a4Height - cardHeightMm) / 2);

      // Warm parchment page fill matching the bill
      pdf.setFillColor(250, 247, 242);
      pdf.rect(0, 0, a4Width, isMultiPageOrLong ? cardHeightMm + 24 : a4Height, "F");

      pdf.addImage(imgData, "PNG", posX, posY, cardWidthMm, cardHeightMm, undefined, "FAST");

      const sanitizedRestName = (restaurant?.name || "Restaurant")
        .replace(/[^a-zA-Z0-9]/g, "_")
        .replace(/_+/g, "_");
      const cleanOrderId = order.id.replace("#", "");
      const fileName = `${sanitizedRestName}_Bill_${cleanOrderId}.pdf`;

      pdf.save(fileName);
      toast.success("Bill PDF downloaded successfully!", {
        id: toastId,
        description: `Saved as ${fileName}`,
      });
    } catch (err) {
      console.error("PDF generation failed:", err);
      toast.error("Could not generate PDF", {
        id: toastId,
        description: "Please use Print Bill as a fallback.",
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${restaurant?.name || "Restaurant"} Bill - ${order?.id}`,
          text: `Dine-in bill for Table ${order?.tableNumber} (${order?.id})`,
          url,
        });
      } catch {
        // user dismissed share sheet
      }
    } else {
      navigator.clipboard.writeText(url).then(() => {
        toast.success("Receipt link copied to clipboard!");
      });
    }
  };

  if (loading) {
    return (
      <CustomerShell>
        <PageLoader
          fullScreen={false}
          title="Loading your order receipt…"
          subtitle="Retrieving verified order & payment details"
        />
      </CustomerShell>
    );
  }

  const handleSyncPayment = async () => {
    if (!order) return;
    setSyncingPayment(true);
    try {
      const {
        data: { session },
      } = await db.auth.getSession();
      const res = await fetch("/api/razorpay/sync-order", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + session?.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: order.rawId }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.paid) {
        toast.success("Payment confirmed!", {
          description: data.utr ? `UTR: ${data.utr}` : "Your tax invoice is now ready.",
        });
        const refreshed = await fetchOrderReceipt(order.rawId);
        if (refreshed) setOrder(refreshed);
      } else {
        if (data?.status === "failed") {
          const refreshed = await fetchOrderReceipt(order.rawId);
          if (refreshed) setOrder(refreshed);
        }
        toast.info(
          data?.status === "failed"
            ? "This payment was not completed. Please place a fresh order from the menu."
            : "Payment is still pending. If money was debited, check again in a few seconds.",
        );
      }
    } catch {
      toast.error("Could not check payment status right now.");
    } finally {
      setSyncingPayment(false);
    }
  };

  if (!order) {
    return (
      <CustomerShell>
        <div className="mx-auto max-w-md py-16 text-center px-4">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-destructive/10 text-destructive mb-4">
            <Receipt className="size-8" />
          </div>
          <h1 className="text-xl font-bold">Order not found</h1>
          <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
            We couldn&apos;t locate an order with code &quot;{rawParamId}&quot;. Please verify the order number or check your live track status.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/track"
              className="press inline-flex rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90"
            >
              Track Live Order
            </Link>
            <Link
              href="/menu"
              className="press inline-flex rounded-full border border-border bg-card px-5 py-2.5 text-xs font-semibold hover:bg-surface"
            >
              Back to Menu
            </Link>
          </div>
        </div>
      </CustomerShell>
    );
  }

  if (order.paymentStatus !== "paid") {
    const isFailed = order.paymentStatus === "failed";
    return (
      <CustomerShell>
        <div className="mx-auto max-w-lg px-4 pb-28 pt-6">
          <header className="flex items-center gap-3 pb-4">
            <Link
              href="/orders"
              aria-label="Back to orders"
              className="press grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card hover:bg-surface"
            >
              <ChevronLeft className="size-5" />
            </Link>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Order Summary</h1>
              <p className="text-xs text-muted-foreground">
                Order {order.id} · Table {order.tableNumber}
              </p>
            </div>
          </header>

          <div className="surface-card space-y-5 rounded-3xl p-6">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Payment Status
                </p>
                <p className="mt-1 text-base font-bold capitalize">
                  {isFailed ? "Payment Failed" : "Payment Pending"}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                  isFailed ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"
                }`}
              >
                {isFailed ? "Failed" : "Pending"}
              </span>
            </div>

            <div className="rounded-2xl bg-surface-warm p-4 text-xs leading-relaxed text-muted-foreground">
              <p className="font-semibold text-foreground">
                Kitchen Status: Awaiting Payment (Not sent to kitchen)
              </p>
              <p className="mt-1">
                A Tax Invoice &amp; Official Receipt is generated only after payment is confirmed.
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Items in this order
              </p>
              <ul className="divide-y divide-border text-sm">
                {order.items.map((item, idx) => (
                  <li key={idx} className="flex items-center justify-between py-2">
                    <span>
                      <span className="font-medium">{item.name}</span>{" "}
                      <span className="text-xs text-muted-foreground">× {item.qty}</span>
                    </span>
                    <span className="font-semibold">{inr(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-base font-bold">
                <span>Total</span>
                <span>{inr(order.grandTotal)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <button
                type="button"
                disabled={syncingPayment}
                onClick={handleSyncPayment}
                className="press inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-xs font-semibold text-primary-foreground disabled:opacity-60"
              >
                <RefreshCw className={`size-3.5 ${syncingPayment ? "animate-spin" : ""}`} />
                {syncingPayment ? "Checking Razorpay…" : "Check Payment Status"}
              </button>
              <Link
                href="/menu"
                className="press inline-flex flex-1 items-center justify-center rounded-full border border-border bg-card px-5 py-3 text-xs font-semibold hover:bg-surface"
              >
                Order Again
              </Link>
            </div>
          </div>
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell>
      <section id="thermal-bill" hidden>
        <header>
          <strong>{restaurant?.name || "TableTalk"}</strong>
          {restaurant?.address && <div>{restaurant.address}</div>}
          <b>DINE-IN RECEIPT</b>
        </header>
        <div>Order {order.id}</div>
        <div>Table {order.tableNumber} · {order.createdAt}</div>
        <div>Kitchen {order.kitchenStage}</div>
        <div>Payment {order.paymentStatus} · {order.paymentMethod === "counter" ? "Counter / Cash" : "Online / UPI"}</div>
        <table>
          <thead>
            <tr><th>Item</th><th>Qty</th><th>Amount</th></tr>
          </thead>
          <tbody>
            {order.items.map((item, index) => (
              <tr key={index}>
                <td>
                  {item.name}
                  {!!item.options?.length && <div>{item.options.join(", ")}</div>}
                </td>
                <td>{item.qty}</td>
                <td>{inr(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <footer>
          <div>Subtotal <span>{inr(order.subtotal)}</span></div>
          {order.discount > 0 && <div>Discount <span>-{inr(order.discount)}</span></div>}
          <div>Taxes &amp; GST <span>{inr(order.tax)}</span></div>
          <div><b>TOTAL</b> <b>{inr(order.grandTotal)}</b></div>
          <p>Thank you for dining with us!</p>
        </footer>
      </section>
      {/* Top Header & Actions Bar */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-3 sm:px-4 pb-4 pt-6 max-w-lg mx-auto">
        <div className="flex items-center gap-3">
          <Link
            href="/orders"
            aria-label="Back to orders"
            className="press grid size-10 place-items-center rounded-full bg-card border border-border hover:bg-surface transition-colors shrink-0"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">Tax Invoice & Bill</h1>
            <p className="text-xs text-muted-foreground">
              Order {order.id} · Table {order.tableNumber}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="press inline-flex items-center gap-1.5 rounded-full bg-[#1C1814] text-[#FAF7F2] px-4 py-2 text-xs font-semibold shadow-md hover:bg-[#2F2923] transition-colors disabled:opacity-70"
            title="Download PDF with Watermark"
          >
            {downloadingPdf ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="size-3.5 text-[#C5A059]" />
                <span>Download Bill PDF</span>
              </>
            )}
          </button>

          <button
            onClick={handlePrint}
            className="press grid size-9 place-items-center rounded-full border border-border bg-card hover:bg-surface transition-colors"
            title="Print bill"
          >
            <Printer className="size-4 text-muted-foreground" />
          </button>

          <button
            onClick={handleShare}
            className="press grid size-9 place-items-center rounded-full border border-border bg-card hover:bg-surface transition-colors"
            title="Share receipt link"
          >
            <Share2 className="size-4 text-muted-foreground" />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div className="mx-auto max-w-lg px-3 sm:px-4 pb-16 space-y-6">
        {/* ── THE LUXURY WATERMARKED BILL CARD (MATCHING USER REFERENCE IMAGE) ── */}
        <div
          ref={receiptCardRef}
          id="receipt-print-area"
          style={{
            backgroundColor: "#FAF7F2",
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            color: "#1C1814",
          }}
          className="relative w-full max-w-[480px] mx-auto rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-[0_12px_45px_rgba(0,0,0,0.07)] border border-[#E3D9C6] overflow-hidden"
        >
          {/* Subtle Paper Texture Noise overlay */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage: `radial-gradient(#000 1px, transparent 1px)`,
              backgroundSize: "16px 16px",
            }}
          />

          {/* ── 1. Top Crown Saffron / Lotus Motif (LottieFiles Animated) ── */}
          <div className="flex items-center justify-center gap-3 mb-2">
            <div className="h-[1px] w-10 sm:w-16 bg-[#D4C3A3]" />
            <LottieFlower className="w-10 sm:w-12 h-6 sm:h-7" />
            <div className="h-[1px] w-10 sm:w-16 bg-[#D4C3A3]" />
          </div>

          {/* ── 2. Brand Name & Header ── */}
          <div className="text-center">
            <h2
              style={{ fontFamily: "'Playfair Display', 'Cormorant Garamond', Georgia, serif" }}
              className="text-2xl sm:text-4xl font-bold tracking-tight text-[#1E1915] flex items-center justify-center gap-1.5"
            >
              <span>{restaurant?.name || "TableTalk"}</span>
              <span className="size-1.5 sm:size-2 rounded-full bg-[#B8860B] inline-block mb-1" />
            </h2>
            <p className="mt-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.2em] text-[#4A3F33]">
              {restaurant?.tagline || ""}
            </p>
            <p className="mt-0.5 text-[11px] sm:text-xs text-[#6F6050] font-normal">
              {restaurant?.address || ""}
            </p>
          </div>

          {/* ── 3. Section Header: VERIFIED DINE-IN RECEIPT ── */}
          <div className="flex items-center gap-2 sm:gap-3 my-5 sm:my-6">
            <div className="h-[1px] flex-1 bg-[#D8C7A8]" />
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.2em] text-[#2C241D] text-center">
              VERIFIED DINE-IN RECEIPT
            </span>
            <div className="h-[1px] flex-1 bg-[#D8C7A8]" />
          </div>

          {/* ── 4. 2-Column Metadata Grid (Paired Rows for Absolute Alignment) ── */}
          <div className="relative pb-5 sm:pb-6 border-b border-[#D8C7A8]">
            {/* Center vertical divider */}
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1px] bg-[#D8C7A8]" />

            <div className="grid grid-cols-2 gap-y-4 sm:gap-y-4.5">
              {/* Row 1: Order ID & Table Seating */}
              <div className="pr-3 sm:pr-4 flex items-start gap-2 sm:gap-2.5 min-w-0 overflow-visible">
                <div className="size-6 sm:size-7 rounded border border-[#B89C79] grid place-items-center text-[#9E7D47] shrink-0 mt-0.5">
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 3 2V2l-3 2-3-2-3 2-3-2Z" />
                    <line x1="8" y1="7" x2="16" y2="7" />
                    <line x1="8" y1="12" x2="16" y2="12" />
                  </svg>
                </div>
                <div className="min-w-0 overflow-visible">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#7A6C5D] mb-0.5">ORDER ID</p>
                  <p className="text-xs sm:text-sm font-extrabold text-[#1A1613] tracking-tight leading-normal whitespace-nowrap">{order.id}</p>
                </div>
              </div>

              <div className="pl-3 sm:pl-4 flex items-start gap-2 sm:gap-2.5 min-w-0 overflow-visible">
                <div className="size-6 sm:size-7 rounded border border-[#B89C79] grid place-items-center text-[#9E7D47] shrink-0 mt-0.5">
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 6h16v4H4z" />
                    <path d="M6 10v9M18 10v9M9 6V3M15 6V3" />
                  </svg>
                </div>
                <div className="min-w-0 overflow-visible">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#7A6C5D] mb-0.5">TABLE SEATING</p>
                  <p className="text-xs sm:text-sm font-extrabold text-[#1A1613] leading-normal whitespace-nowrap">Table {order.tableNumber}</p>
                </div>
              </div>

              {/* Row 2: Date & Time & Preparation Stage */}
              <div className="pr-3 sm:pr-4 flex items-start gap-2 sm:gap-2.5 min-w-0 overflow-visible">
                <div className="size-6 sm:size-7 rounded border border-[#B89C79] grid place-items-center text-[#9E7D47] shrink-0 mt-0.5">
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </div>
                <div className="min-w-0 overflow-visible">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#7A6C5D] mb-0.5">DATE & TIME</p>
                  <p className="text-[11px] sm:text-xs font-bold text-[#1A1613] leading-normal">{order.createdAt}</p>
                </div>
              </div>

              <div className="pl-3 sm:pl-4 flex items-start gap-2 sm:gap-2.5 min-w-0 overflow-visible">
                <div className="size-6 sm:size-7 rounded border border-[#B89C79] grid place-items-center text-[#9E7D47] shrink-0 mt-0.5">
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 18h12v3H6z" />
                    <path d="M6 14a4 4 0 0 1-2-3.5A4 4 0 0 1 8 7a4 4 0 0 1 8 0 4 4 0 0 1 4 3.5A4 4 0 0 1 18 14H6Z" />
                  </svg>
                </div>
                <div className="min-w-0 overflow-visible">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#7A6C5D] mb-0.5">PREPARATION STAGE</p>
                  <p className="text-xs sm:text-xs font-bold capitalize text-[#1A1613] leading-normal">{order.kitchenStage}</p>
                </div>
              </div>

              {/* Row 3: Payment Status & Payment Mode */}
              <div className="pr-3 sm:pr-4 flex items-start gap-2 sm:gap-2.5 min-w-0 overflow-visible">
                <div className="size-6 sm:size-7 rounded border border-[#B89C79] grid place-items-center text-[#9E7D47] shrink-0 mt-0.5">
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="2" y="5" width="20" height="14" rx="2" />
                    <line x1="2" y1="10" x2="22" y2="10" />
                  </svg>
                </div>
                <div className="min-w-0 overflow-visible">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#7A6C5D] mb-0.5">PAYMENT STATUS</p>
                  <p className="text-xs sm:text-xs font-bold capitalize text-[#1A1613] leading-normal">{order.paymentStatus}</p>
                </div>
              </div>

              <div className="pl-3 sm:pl-4 flex items-start gap-2 sm:gap-2.5 min-w-0 overflow-visible">
                <div className="size-6 sm:size-7 rounded border border-[#B89C79] grid place-items-center text-[#9E7D47] shrink-0 mt-0.5">
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="2" y="6" width="20" height="12" rx="2" />
                    <circle cx="12" cy="12" r="2" />
                    <line x1="6" y1="12" x2="6.01" y2="12" />
                    <line x1="18" y1="12" x2="18.01" y2="12" />
                  </svg>
                </div>
                <div className="min-w-0 overflow-visible">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#7A6C5D] mb-0.5">PAYMENT MODE</p>
                  <p className="text-xs sm:text-xs font-bold text-[#1A1613] leading-normal">
                    {order.paymentMethod === "counter" ? "Counter / Cash" : "Online / UPI"}
                  </p>
                </div>
              </div>
            </div>

            {/* Extra Order Status & Verified Payment Details */}
            <div className="mt-3 border-t border-[#E6DAC5] pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="flex items-center justify-between sm:block">
                <span className="font-bold uppercase tracking-wider text-[#7A6C5D]">KITCHEN STATUS: </span>
                <span className="font-bold capitalize text-[#1A1613]">{order.kitchenStage}</span>
              </div>
              {order.paymentDetails?.capturedAt && (
                <div className="flex items-center justify-between sm:block">
                  <span className="font-bold uppercase tracking-wider text-[#7A6C5D]">PAID AT: </span>
                  <span className="font-bold text-[#1A1613]">{order.paymentDetails.capturedAt}</span>
                </div>
              )}
              {order.paymentDetails?.vpa && (
                <div className="flex items-center justify-between sm:block">
                  <span className="font-bold uppercase tracking-wider text-[#7A6C5D]">UPI VPA: </span>
                  <span className="font-mono font-semibold text-[#1A1613]">{order.paymentDetails.vpa}</span>
                </div>
              )}
              {order.paymentDetails?.utr && (
                <div className="flex items-center justify-between sm:block">
                  <span className="font-bold uppercase tracking-wider text-[#7A6C5D]">UTR / RRN: </span>
                  <span className="font-mono font-bold text-[#1A1613]">{order.paymentDetails.utr}</span>
                </div>
              )}
              {order.paymentDetails?.providerPaymentId && (
                <div className="flex items-center justify-between sm:col-span-2">
                  <span className="font-bold uppercase tracking-wider text-[#7A6C5D]">PAYMENT ID: </span>
                  <span className="font-mono text-[#1A1613]">{order.paymentDetails.providerPaymentId}</span>
                </div>
              )}
              {order.paymentDetails?.failureReason && order.paymentStatus !== "paid" && (
                <div className="sm:col-span-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-red-700">
                  {order.paymentDetails.failureReason}
                </div>
              )}
            </div>
          </div>

          {/* ── 5. Section Header: ITEMIZED ORDER SUMMARY ── */}
          <div className="flex items-center gap-2 sm:gap-3 my-5 sm:my-6">
            <div className="h-[1px] flex-1 bg-[#D8C7A8]" />
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.2em] text-[#2C241D] text-center">
              ITEMIZED ORDER SUMMARY
            </span>
            <div className="h-[1px] flex-1 bg-[#D8C7A8]" />
          </div>

          {/* ── 6. Itemized Dishes List ── */}
          <div className="space-y-2.5">
            {/* Table Header */}
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-extrabold uppercase tracking-widest text-[#7A6C5D] pb-1 border-b border-[#E5DAC6]">
              <span>ITEM</span>
              <span>AMOUNT</span>
            </div>

            {/* Rows */}
            {order.items.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between text-xs sm:text-sm pt-1 pb-1.5 border-b border-[#EFE8DA] last:border-0"
              >
                <div className="pr-3 min-w-0">
                  <p className="font-semibold text-[#1F1914] leading-snug">
                    {item.name}{" "}
                    <span className="text-[11px] sm:text-xs font-normal text-[#7A6C5D] whitespace-nowrap">
                      × {item.qty}
                    </span>
                  </p>
                  {item.options && item.options.length > 0 && (
                    <p className="text-[10px] sm:text-[11px] text-[#8C7A68] mt-0.5">
                      {item.options.join(", ")}
                    </p>
                  )}
                </div>
                <span className="font-bold text-[#1F1914] shrink-0 text-xs sm:text-sm pl-2">
                  {inr(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          {/* ── 7. Financial Subtotals ── */}
          <div className="mt-4 pt-3 space-y-1.5 border-t border-[#D8C7A8] text-xs">
            <div className="flex justify-between items-center text-[#4A3F33]">
              <span className="font-medium text-[11px] sm:text-xs">Item Subtotal</span>
              <span className="font-bold text-[#1A1613] text-xs sm:text-sm">{inr(order.subtotal)}</span>
            </div>

            {order.discount > 0 && (
              <div className="flex justify-between items-center text-emerald-700">
                <span className="font-medium text-[11px] sm:text-xs">Discount Applied</span>
                <span className="font-bold text-xs sm:text-sm">-{inr(order.discount)}</span>
              </div>
            )}

            <div className="flex justify-between items-center text-[#4A3F33]">
              <span className="font-medium text-[11px] sm:text-xs">Taxes & GST</span>
              <span className="font-bold text-[#1A1613] text-xs sm:text-sm">{inr(order.tax)}</span>
            </div>
          </div>

          {/* ── 8. GRAND TOTAL LUXURY BANNER (MATCHING REFERENCE IMAGE) ── */}
          <div className="mt-5 relative">
            <div
              style={{
                backgroundColor: "#E2D3BE",
                borderColor: "#B89C79",
              }}
              className="rounded-xl border-2 p-3 sm:p-4 flex items-center justify-between shadow-inner relative overflow-hidden"
            >
              {/* Corner Notches */}
              <div className="absolute top-1 left-1 size-1.5 border-t border-l border-[#8A6F4E]" />
              <div className="absolute top-1 right-1 size-1.5 border-t border-r border-[#8A6F4E]" />
              <div className="absolute bottom-1 left-1 size-1.5 border-b border-l border-[#8A6F4E]" />
              <div className="absolute bottom-1 right-1 size-1.5 border-b border-r border-[#8A6F4E]" />

              <span className="text-[11px] sm:text-xs font-extrabold text-[#241C15] uppercase tracking-[0.16em] sm:tracking-[0.2em] pl-1 sm:pl-2">
                GRAND TOTAL
              </span>
              <span
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                className="text-xl sm:text-3xl font-extrabold text-[#17120D] pr-1 sm:pr-2 tracking-tight"
              >
                {inr(order.grandTotal)}
              </span>
            </div>
          </div>

          {/* ── 9. Footer Note with Lotus & Diamond (LottieFiles Animated) ── */}
          <div className="mt-7 text-center relative z-10">
            <div className="flex items-center justify-center gap-3 mb-2.5">
              <div className="h-[1px] w-10 sm:w-16 bg-[#D4C3A3]" />
              <LottieFlower className="w-8 sm:w-9 h-5 sm:h-6" />
              <div className="h-[1px] w-10 sm:w-16 bg-[#D4C3A3]" />
            </div>

            <p
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              className="text-base sm:text-lg italic text-[#2D241C] font-semibold tracking-wide"
            >
              Thank you for dining with us!
            </p>
            <p className="mt-0.5 text-[10px] sm:text-[11px] text-[#6E5F50] font-normal">
              Please retain this receipt for your records.
            </p>
            <div className="mt-1 text-[#A37B3E] text-xs">◆</div>
          </div>

          {/* ── 10. Framed Lower Boundary Line ── */}
          <div className="mt-5 mb-0 px-3 sm:px-6 relative flex items-center justify-center">
            <svg className="w-full h-3 text-[#D8C7A8]" viewBox="0 0 400 12" fill="none" preserveAspectRatio="none">
              <path d="M 5,2 L 25,2 L 32,9 L 368,9 L 375,2 L 395,2" stroke="currentColor" strokeWidth="1" />
            </svg>
          </div>

          {/* ── 11. ROYAL BLOOMING LOTUS FLOWER WATERMARK AT BOTTOM EDGE (LottieFiles Animated) ── */}
          <div className="flex justify-center -mb-5 sm:-mb-8 overflow-hidden pointer-events-none select-none">
            <div className="w-64 sm:w-80 h-24 sm:h-32 opacity-[0.38] relative">
              <LottieBottomLotus className="w-full h-full text-[#9C7942]" />
            </div>
          </div>
        </div>

        {/* ── 11. Review & Feedback Section (Below the Bill) ── */}
        <div className="surface-card p-4 sm:p-6 rounded-2xl border border-border shadow-sm">
          <h2 className="flex items-center gap-2 text-sm sm:text-base font-bold">
            <MessageSquareText className="size-4 sm:size-5 text-primary" /> Share your dining feedback
          </h2>

          {submitted ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-warm p-4 text-xs sm:text-sm text-foreground">
              <CheckCircle2 className="size-5 sm:size-6 text-success shrink-0" />
              <div>
                <p className="font-semibold">Review recorded</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Thank you! Your rating and comments have been shared with the kitchen and manager.
                </p>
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
                      <Star
                        className={`size-6 sm:size-7 ${
                          star <= rating ? "fill-accent text-accent" : "text-border"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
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
                        <Star
                          className={`size-4 sm:size-5 ${
                            star <= foodRating ? "fill-accent text-accent" : "text-border"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground">
                    Service Quality
                  </label>
                  <div className="mt-1 flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setServiceRating(star)}
                        className="press p-0.5"
                      >
                        <Star
                          className={`size-4 sm:size-5 ${
                            star <= serviceRating ? "fill-accent text-accent" : "text-border"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Comments / Suggestions
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="How was the taste, presentation, and service speed?"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-border bg-card p-3 text-xs sm:text-sm outline-none placeholder:text-muted-foreground focus:border-primary transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="press flex w-full items-center justify-center rounded-full bg-primary py-3 text-xs sm:text-sm font-semibold text-primary-foreground shadow-[var(--shadow-lift)] disabled:opacity-50"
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


