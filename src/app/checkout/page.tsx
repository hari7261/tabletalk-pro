"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Building2, CreditCard, Landmark, ShieldCheck, Smartphone, Wallet } from "lucide-react";
import { Suspense, useEffect, useState, useRef } from "react";
import { toast } from "sonner";

import { AuthModal } from "@/components/auth/AuthModal";
import { CustomerShell } from "@/components/food/CustomerShell";
import { useAuth } from "@/lib/auth-store";
import { useCart } from "@/lib/cart-store";
import { inr } from "@/lib/menu-data";
import { db, venue } from "@/lib/venue";
import { validateAndCalculateOrder } from "@/lib/services/payment";
import { fetchRestaurantInfo, type RestaurantInfo } from "@/lib/services/restaurant";

const methods = [
  { id: "upi", label: "UPI", hint: "GPay, PhonePe, Paytm", icon: Smartphone },
  { id: "card", label: "Card", hint: "Visa, Mastercard, RuPay", icon: CreditCard },
  { id: "netbanking", label: "Net Banking", hint: "All major banks", icon: Landmark },
  { id: "wallet", label: "Wallets", hint: "Paytm, Amazon Pay", icon: Wallet },
];

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

function CheckoutContent() {
  const searchParams = useSearchParams();
  const mode = (searchParams.get("mode") as "online" | "counter") || "online";

  const { lines, coupon, count, clear } = useCart();
  const { user } = useAuth();
  const router = useRouter();

  const [method, setMethod] = useState("upi");
  const [busy, setBusy] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Client order token for idempotency
  const clientOrderTokenRef = useRef(false);

  const [restaurant, setRestaurant] = useState<RestaurantInfo>({
    name: "Restaurant",
    tagline: "",
    address: "",
    table: "",
    rating: 4.8,
    reviews: 0,
  });

  const [serverTotal, setServerTotal] = useState(0);
  const [taxRate, setTaxRate] = useState(5.0);
  const [currency, setCurrency] = useState("INR");
  const [onlineReady, setOnlineReady] = useState<boolean | null>(null);
  const [counterEnabled, setCounterEnabled] = useState(false);

  useEffect(() => {
    const savedTable =
      typeof window !== "undefined" ? sessionStorage.getItem("active_table_number") || "" : "";
    fetchRestaurantInfo().then((res) => {
      setRestaurant({
        ...res,
        table: savedTable || res.table,
      });
    });
    venue()
      .then(async (r) => {
        const [{ data }, gateway] = await Promise.all([
          db.rpc("tt_channels", { r }),
          fetch("/api/razorpay/availability")
            .then((res) => res.json())
            .catch(() => ({ enabled: false })),
        ]);
        setCounterEnabled(!!data?.counter);
        setOnlineReady(!!(data?.online && gateway?.enabled));
      })
      .catch(() => {
        setOnlineReady(false);
        setCounterEnabled(false);
      });
    if (lines.length > 0) {
      validateAndCalculateOrder(lines, coupon).then((res) => {
        if (res.valid) {
          setServerTotal(res.grandTotal);
          setTaxRate(res.taxRate);
          setCurrency(res.currency);
        }
      });
    }
  }, [lines, coupon]);

  const handlePlaceOrder = async (overrideUser?: any) => {
    const activeUser = overrideUser || user;
    // 1. Auth Check (Mandatory before order placement)
    if (!activeUser) {
      toast.info("Please login or register to complete your order", {
        description: "Your cart items will be preserved.",
      });
      setShowAuthModal(true);
      return;
    }

    if (!restaurant.table) {
      toast.error("Select a table or scan a QR code first");
      return;
    }
    if (clientOrderTokenRef.current) return;
    clientOrderTokenRef.current = true;
    setBusy(true);
    try {
      // 2. Dynamic Server-side Price & Inventory Recalculation
      const calc = await validateAndCalculateOrder(lines, coupon);
      if (!calc.valid) {
        setBusy(false);
        toast.error("Order validation failed", { description: calc.error });
        return;
      }

      if (mode === "online" && !(await fetch("/api/razorpay/availability").then((res) => res.json())).enabled)
        throw Error("Online payment is unavailable. Return to your cart for payment options.");
      const r = await venue();
      const basket = lines.map(({ itemId, qty, options }) => ({ itemId, qty, options }));
      const key =
        "checkout:" +
        JSON.stringify([r, activeUser.id, restaurant.table, basket, coupon, mode, method, calc.grandTotal]);
      const token = sessionStorage.getItem(key) || crypto.randomUUID();
      sessionStorage.setItem(key, token);
      const { data: order, error } = await db.rpc("tt_checkout", {
        r,
        seat: restaurant.table,
        lines: basket,
        code: coupon || null,
        method: mode === "online" ? method : "counter",
        token,
        expected: calc.grandTotal,
      });
      if (error || !order)
        throw Error(
          error?.code === "P0001"
            ? error.message
            : "Checkout unavailable. Check your table and refresh the menu.",
        );
      const api = async (path: string, fields = {}) => {
        const {
          data: { session },
        } = await db.auth.getSession();
        const res = await fetch("/api/razorpay/" + path, {
          method: "POST",
          headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
          body: JSON.stringify({ id: order.id, ...fields }),
        });
        const result = await res.json();
        if (!res.ok) throw Error(result.error);
        return result;
      };
      if (mode === "online" && !order.paid) {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          setBusy(false);
          toast.error("Failed to load Razorpay SDK", {
            description: "Please check your internet connection and try again.",
          });
          return;
        }

        const rzp = await api("create-order");

        const paymentResult = await new Promise<{
          success: boolean;
          paymentId?: string;
          signature?: string;
          error?: string;
        }>((resolve) => {
          const options = {
            key: rzp.keyId,
            amount: rzp.amount,
            currency: calc.currency || "INR",
            name: restaurant.name,
            description: `Table ${restaurant.table} Dine-in Order`,
            order_id: rzp.razorpayOrderId,
            prefill: {
              name: activeUser?.user_metadata?.name || "",
              email: activeUser?.email || "",
              contact: activeUser?.user_metadata?.phone || "",
            },
            theme: {
              color: "#E53935",
            },
            handler: function (response: any) {
              resolve({
                success: true,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              });
            },
            modal: {
              ondismiss: function () {
                resolve({ success: false, error: "Payment cancelled by user." });
              },
            },
          };

          const rzpInstance = new (window as any).Razorpay(options);

          rzpInstance.on("payment.failed", function (response: any) {
            resolve({
              success: false,
              error: response.error?.description || "Payment transaction failed.",
            });
          });

          rzpInstance.open();
        });

        if (!paymentResult.success) {
          setBusy(false);
          toast.error("Payment failed", { description: paymentResult.error });
          return;
        }

        await api("verify-payment", paymentResult);
      }
      sessionStorage.removeItem(key);
      const orderRes = { formattedId: order.id };
      setBusy(false);
      clear();
      toast.success(mode === "online" ? "Payment successful!" : "Order placed at counter", {
        description: `Order #${orderRes.formattedId.slice(0, 8).toUpperCase()} · Table ${restaurant.table} · ${inr(calc.grandTotal)}`,
      });
      router.push(`/track?orderId=${encodeURIComponent(orderRes.formattedId)}`);
    } catch (err: unknown) {
      setBusy(false);
      const msg = err instanceof Error ? err.message : "Failed to place order";
      toast.error("Order processing error", { description: msg });
    } finally {
      clientOrderTokenRef.current = false;
      setBusy(false);
    }
  };

  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 pb-32 pt-8">
        <h1 className="text-2xl font-bold">{mode === "online" ? "Payment" : "Pay at counter"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {count} item{count === 1 ? "" : "s"} ·{" "}
          {restaurant.table ? `Table ${restaurant.table}` : "No table selected"}
        </p>

        {!restaurant.table && (
          <div className="surface-card mt-5 flex items-center justify-between gap-3 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <span>Choose your table before placing your order.</span>
            <a
              href={restaurant.slug ? `/${restaurant.slug}` : "/"}
              className="shrink-0 rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Choose table
            </a>
          </div>
        )}

        <div className="surface-card mt-6 p-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="block text-sm text-muted-foreground">Estimated total</span>
              <span className="block text-[11px] text-muted-foreground">
                Includes {taxRate}% GST ({currency})
              </span>
            </div>
            <span className="text-2xl font-bold">{inr(serverTotal)}</span>
          </div>
        </div>

        {mode === "online" ? (
          onlineReady === false ? (
            <div className="surface-card mt-6 space-y-3 p-5">
              <p className="text-sm font-semibold">Online payment is currently unavailable</p>
              <p className="text-sm text-muted-foreground">
                Digital payments (UPI, Cards, Net Banking, Wallets) haven&apos;t been switched on for this
                restaurant yet.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {counterEnabled && (
                  <a
                    href="/checkout?mode=counter"
                    className="press rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
                  >
                    Switch to Pay at counter
                  </a>
                )}
                <a
                  href="/cart"
                  className="press rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold"
                >
                  Back to cart
                </a>
              </div>
            </div>
          ) : (
            <>
              <h2 className="mt-7 text-lg font-semibold">Choose a payment method</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {methods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={`press flex items-center gap-3 rounded-3xl border p-4 text-left transition-colors ${
                      method === m.id ? "border-primary bg-surface-warm" : "border-border bg-card"
                    }`}
                  >
                    <span className="grid size-10 place-items-center rounded-2xl bg-surface">
                      <m.icon className="size-5 text-primary" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">{m.label}</span>
                      <span className="block text-xs text-muted-foreground">{m.hint}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-success" /> Secured by Razorpay · UPI, Cards, Net Banking &amp;
                Wallets
              </p>
            </>
          )
        ) : (
          <div className="surface-card mt-6 flex gap-3 p-5">
            <Building2 className="size-5 shrink-0 text-primary" />
            <p className="text-sm text-muted-foreground">
              Your order goes straight to the kitchen. Settle the bill at the counter when you&apos;re done — your
              table number is attached automatically.
            </p>
          </div>
        )}

        {!user && (
          <p className="mt-5 text-center text-xs text-muted-foreground">
            No login was needed to browse the menu. Sign in quickly when placing your order so you can track it live.
          </p>
        )}

        <button
          type="button"
          disabled={busy || count === 0 || !restaurant.table || (mode === "online" && onlineReady === false)}
          onClick={handlePlaceOrder}
          className="press mt-4 w-full rounded-full bg-primary py-4 text-base font-semibold text-primary-foreground shadow-[var(--shadow-lift)] disabled:opacity-60"
        >
          {busy
            ? "Processing order..."
            : !user
              ? mode === "online"
                ? `Sign in & pay ${inr(serverTotal)}`
                : "Sign in & place order"
              : mode === "online"
                ? `Pay ${inr(serverTotal)} with Razorpay`
                : "Place order"}
        </button>

        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          onSuccess={(loggedInUser) => {
            setShowAuthModal(false);
            handlePlaceOrder(loggedInUser);
          }}
        />
      </div>
    </CustomerShell>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm font-semibold text-muted-foreground">Loading checkout...</div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
