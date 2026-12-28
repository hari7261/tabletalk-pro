"use client";

import { useRouter } from "next/navigation";
import { ShieldCheck, Smartphone } from "lucide-react";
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
  const { lines, coupon, count, clear } = useCart();
  const { user } = useAuth();
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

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
  const [missingKeys, setMissingKeys] = useState<string[]>([]);
  const [restaurantOnline, setRestaurantOnline] = useState<boolean>(true);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const attemptKey = useRef("");
  const submittedBasket = useRef("");
  const [syncing, setSyncing] = useState(false);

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
            .catch(() => ({ enabled: false, missing: [] })),
        ]);
        const rOnline = !!data?.online;
        const gwReady = !!gateway?.enabled;
        setRestaurantOnline(rOnline);
        setMissingKeys(Array.isArray(gateway?.missing) ? gateway.missing : []);
        setOnlineReady(rOnline && gwReady);
      })
      .catch(() => {
        setOnlineReady(false);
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

  const syncPendingOrder = async (orderId: string, silent = false) => {
    setSyncing(true);
    try {
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!session?.access_token) return false;
      const res = await fetch("/api/razorpay/sync-order", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + session.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: orderId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Error("Payment check unavailable");
      if (data?.paid || data?.status === "failed") {
        if (attemptKey.current) sessionStorage.removeItem(attemptKey.current);
        setPendingOrderId(null);
      }
      if (data?.status === "failed") {
        toast.error("Payment failed", {description:"Your cart is ready for a new order."});
        return false;
      }
      if (data?.paid) {
        const basket = lines.map(({itemId,qty,options})=>({itemId,qty,options}));
        if (attemptKey.current && submittedBasket.current === JSON.stringify(basket)) clear();
        toast.success("Payment confirmed!", {
          description: data.utr ? `UTR: ${data.utr}` : "Your order has been sent to the kitchen.",
        });
        router.push(`/track?orderId=${encodeURIComponent(orderId)}`);
        return true;
      }
      if (!silent) {
        toast.info(
          "Payment is still pending. If money was debited, check again before paying.",
        );
      }
      return false;
    } catch {
      if (!silent) toast.error("Could not verify payment status right now.");
      return false;
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (!pendingOrderId || busy || syncing) return;
    const timer = setTimeout(() => void syncPendingOrder(pendingOrderId, true), 15000);
    return () => clearTimeout(timer);
  }, [pendingOrderId, busy, syncing]);

  const handlePlaceOrder = async (overrideUser?: any) => {
    const activeUser = overrideUser || user;
    if (!activeUser) {
      toast.info("Please sign in to complete your UPI payment", {
        description: "Your cart items are saved.",
      });
      setShowAuthModal(true);
      return;
    }

    if (!restaurant.table) {
      toast.error("Select a table or scan a QR code first");
      return;
    }
    if (pendingOrderId || syncing || clientOrderTokenRef.current) return;
    clientOrderTokenRef.current = true;
    setBusy(true);
    try {
      const calc = await validateAndCalculateOrder(lines, coupon);
      if (!calc.valid) {
        setBusy(false);
        toast.error("Order validation failed", { description: calc.error });
        return;
      }

      const gateway = await fetch("/api/razorpay/availability").then((res) => res.json());
      if (!gateway.enabled) {
        throw Error(
          `Razorpay is not configured on the server${gateway.missing?.length ? ` (missing: ${gateway.missing.join(", ")})` : ""}.`,
        );
      }

      const r = await venue();
      const basket = lines.map(({ itemId, qty, options }) => ({ itemId, qty, options }));
      const key =
        "checkout:" +
        JSON.stringify([r, activeUser.id, restaurant.table, basket, coupon, "online", "upi", calc.grandTotal]);
      const previous = sessionStorage.getItem(key);
      const token = previous || crypto.randomUUID();
      sessionStorage.setItem(key, token);
      const { data: order, error } = await db.rpc("tt_checkout", {
        r,
        seat: restaurant.table,
        lines: basket,
        code: coupon || null,
        method: "upi",
        token,
        expected: calc.grandTotal,
      });
      if (error || !order)
        throw Error(
          error?.code === "P0001"
            ? error.message
            : "Checkout unavailable. Check your table and refresh the menu.",
        );
      if (previous && !order.paid) {
        const {data:existing,error:readError} = await db.from("orders").select("payment_status").eq("id",order.id).single();
        if (readError) throw Error("Check your order history before paying again.");
        if (existing?.payment_status === "failed") {
          sessionStorage.removeItem(key);
          throw Error("Previous payment failed. Tap Pay to start a new order.");
        }
      }
      attemptKey.current = key;
      submittedBasket.current = JSON.stringify(basket);
      setPendingOrderId(order.id);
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
        if (!res.ok) {
          if (result.status === "failed") {
            sessionStorage.removeItem(key);
            setPendingOrderId(null);
          }
          const err = new Error(result.error || "Payment request failed") as Error & { alreadyPaid?: boolean };
          err.alreadyPaid = Boolean(result.alreadyPaid);
          throw err;
        }
        return result;
      };
      if (!order.paid) {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          setBusy(false);
          toast.error("Failed to load Razorpay SDK", {
            description: "Please check your internet connection and try again.",
          });
          return;
        }

        let rzp: any;
        try {
          rzp = await api("create-order");
        } catch (err: any) {
          if (err?.alreadyPaid) {
            setPendingOrderId(null);
            sessionStorage.removeItem(key);
            clear();
            toast.success("Payment already confirmed!", {
              description: "Redirecting to your order status...",
            });
            router.push(`/track?orderId=${encodeURIComponent(order.id)}`);
            return;
          }
          throw err;
        }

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
            config: {
              display: {
                blocks: {
                  upi: {
                    name: "Pay via UPI",
                    instruments: [{ method: "upi" }],
                  },
                },
                sequence: ["block.upi"],
                preferences: {
                  show_default_blocks: false,
                },
              },
            },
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
                resolve({ success: false, error: "Payment cancelled or closed." });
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
          // Even if the UI reported failed/closed, verify with Razorpay in case UPI debited and settled.
          const recovered = await syncPendingOrder(order.id, true);
          if (recovered) {
            sessionStorage.removeItem(key);
            return;
          }
          setBusy(false);
          toast.error("Payment not completed", {
            description: `${paymentResult.error || "Check your UPI app."} If money was debited, tap "Check payment status" below.`,
          });
          return;
        }

        try {
          await api("verify-payment", paymentResult);
        } catch (verifyErr) {
          const recovered = await syncPendingOrder(order.id, true);
          if (recovered) {
            sessionStorage.removeItem(key);
            return;
          }
          throw verifyErr;
        }
      }
      sessionStorage.removeItem(key);
      setPendingOrderId(null);
      const orderRes = { formattedId: order.id };
      setBusy(false);
      clear();
      toast.success("UPI payment successful!", {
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
        <h1 className="text-2xl font-bold">UPI Payment</h1>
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
              <span className="block text-sm text-muted-foreground">Payable total</span>
              <span className="block text-[11px] text-muted-foreground">
                Includes {taxRate}% GST ({currency})
              </span>
            </div>
            <span className="text-2xl font-bold">{inr(serverTotal)}</span>
          </div>
        </div>

        <div className="surface-card mt-6 flex items-center gap-4 border-primary bg-surface-warm p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-card">
            <Smartphone className="size-5 text-primary" />
          </span>
          <div>
            <span className="block text-sm font-semibold">UPI · Razorpay Instant Pay</span>
            <span className="block text-xs text-muted-foreground">
              GPay, PhonePe, Paytm, BHIM, or any UPI app · No offline counter option
            </span>
          </div>
        </div>

        {onlineReady === false && (
          <div className="surface-card mt-5 space-y-2 border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <p className="font-semibold text-destructive">UPI payment is not ready yet</p>
            <p className="text-xs text-muted-foreground">
              {missingKeys.length > 0
                ? `Missing server keys: ${missingKeys.join(", ")}. Add them in your hosting environment variables.`
                : !restaurantOnline
                  ? "Online payments are turned off for this restaurant in the platform console."
                  : "Unable to verify payment settings."}
            </p>
          </div>
        )}

        <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 text-success" /> Secured by Razorpay · Verified and recorded in database
        </p>

        {!user && (
          <p className="mt-5 text-center text-xs text-muted-foreground">
            No login was needed to browse the menu. Verify your name and email with a quick OTP when paying.
          </p>
        )}

        <button
          type="button"
          disabled={busy || !!pendingOrderId || syncing || count === 0 || !restaurant.table || onlineReady === false}
          onClick={() => handlePlaceOrder()}
          className="press mt-4 w-full rounded-full bg-primary py-4 text-base font-semibold text-primary-foreground shadow-[var(--shadow-lift)] disabled:opacity-60"
        >
          {busy
            ? "Opening Razorpay UPI..."
            : pendingOrderId ? "Waiting for payment confirmation"
            : !user
              ? `Verify email & pay ${inr(serverTotal)} via UPI`
              : `Pay ${inr(serverTotal)} via UPI`}
        </button>

        {pendingOrderId && (
          <button
            type="button"
            disabled={syncing || busy}
            onClick={() => syncPendingOrder(pendingOrderId, false)}
            className="press mt-3 w-full rounded-full border border-border bg-card py-3.5 text-sm font-semibold text-foreground hover:border-primary/50 disabled:opacity-60"
          >
            {syncing ? "Checking with Razorpay..." : "Already paid? Check payment status"}
          </button>
        )}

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

