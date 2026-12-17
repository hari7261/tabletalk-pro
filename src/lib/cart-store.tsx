"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchRestaurantSettings } from "./services/payment";
import { fetchCoupons, type CouponData } from "./services/restaurant";
import type { MenuItem } from "./menu-data";

export type CartLine = {
  key: string;
  itemId: string;
  itemTitle?: string;
  unitPrice?: number;
  qty: number;
  options: string[];
  optionsPrice: number;
};

type CartContextValue = {
  lines: CartLine[];
  favorites: string[];
  coupon: string | null;
  cartExpiredAt: number | null;
  timeLeft: number;
  add: (item: MenuItem, qty?: number, options?: { id: string; label: string; price: number }[]) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  toggleFavorite: (id: string) => void;
  applyCoupon: (code: string) => boolean;
  removeCoupon: () => void;
  count: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
};

const CartContext = createContext<CartContextValue | null>(null);

function cartKey(){return "tt-cart:"+sessionStorage.getItem("tt-venue")+":"+sessionStorage.getItem("active_table_number")}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [coupon, setCoupon] = useState<string | null>(null);
  const [cartExpiredAt, setCartExpiredAt] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(cartKey());
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        lines?: CartLine[];
        favorites?: string[];
        coupon?: string | null;
        cartExpiredAt?: number | null;
      };
      setLines(parsed.lines ?? []);
      setFavorites(parsed.favorites ?? []);
      setCoupon(parsed.coupon ?? null);
      setCartExpiredAt(parsed.cartExpiredAt ?? null);
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        cartKey(),
        JSON.stringify({ lines, favorites, coupon, cartExpiredAt }),
      );
    } catch {
      /* storage unavailable */
    }
  }, [lines, favorites, coupon, cartExpiredAt]);

  // Expiration countdown and auto-clear timer
  useEffect(() => {
    if (!cartExpiredAt || lines.length === 0) {
      setTimeLeft(0);
      return;
    }

    const checkAndClear = () => {
      const remaining = Math.max(0, Math.round((cartExpiredAt - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining <= 0) {
        setLines([]);
        setCoupon(null);
        setCartExpiredAt(null);
      }
      return remaining;
    };

    const remaining = checkAndClear();
    if (remaining <= 0) return;

    const interval = setInterval(() => {
      const rem = checkAndClear();
      if (rem <= 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [cartExpiredAt, lines.length]);

  const add: CartContextValue["add"] = useCallback((item, qty = 1, options = []) => {
    const labels = options.map((o) => o.label);
    const optionsPrice = options.reduce((sum, o) => sum + o.price, 0);
    const key = `${item.id}::${labels.slice().sort().join("|")}`;
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l));
      }
      return [
        ...prev,
        {
          key,
          itemId: item.id,
          itemTitle: item.name,
          unitPrice: item.price,
          qty,
          options: labels,
          optionsPrice,
        },
      ];
    });
    setCartExpiredAt(Date.now() + 2 * 60 * 1000);
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setLines((prev) => {
      const next = qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, qty } : l));
      if (next.length === 0) {
        setCartExpiredAt(null);
      } else {
        setCartExpiredAt(Date.now() + 2 * 60 * 1000);
      }
      return next;
    });
  }, []);

  const remove = useCallback((key: string) => {
    setLines((prev) => {
      const next = prev.filter((l) => l.key !== key);
      if (next.length === 0) {
        setCartExpiredAt(null);
      } else {
        setCartExpiredAt(Date.now() + 2 * 60 * 1000);
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setLines([]);
    setCoupon(null);
    setCartExpiredAt(null);
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  }, []);

  const [rate,setRate]=useState(0);
  const [dbCoupons, setDbCoupons] = useState<CouponData[]>([]);

  useEffect(() => {
    if(!sessionStorage.getItem("tt-venue"))return;
    fetchRestaurantSettings().then(s=>setRate(s.taxRate));
    fetchCoupons().then((data) => setDbCoupons(data));
  }, []);

  const applyCoupon = useCallback((code: string) => {
    const normalized = code.trim().toUpperCase();
    if (dbCoupons.some((c) => c.code === normalized)) {
      setCoupon(normalized);
      return true;
    }
    return false;
  }, [dbCoupons]);

  const value = useMemo<CartContextValue>(() => {
    const subtotal = lines.reduce((sum, line) => {
      const price = line.unitPrice || 0;
      return sum + (price + line.optionsPrice) * line.qty;
    }, 0);
    const activeCpn = dbCoupons.find((c) => c.code === coupon);
    const percent = activeCpn ? activeCpn.discount_percent : 0;
    const discount = coupon ? Math.round(subtotal * percent) : 0;
    const tax = Math.round((subtotal - discount) * rate / 100);
    return {
      lines,
      favorites,
      coupon,
      cartExpiredAt,
      timeLeft,
      add,
      setQty,
      remove,
      clear,
      toggleFavorite,
      applyCoupon,
      removeCoupon: () => setCoupon(null),
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal,
      discount,
      tax,
      total: subtotal - discount + tax,
    };
  }, [lines, favorites, coupon, cartExpiredAt, timeLeft, add, setQty, remove, clear, toggleFavorite, applyCoupon, dbCoupons, rate]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}

