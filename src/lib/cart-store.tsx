import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { coupons, menuItems, type MenuItem } from "./menu-data";

export type CartLine = {
  key: string;
  itemId: string;
  qty: number;
  options: string[];
  optionsPrice: number;
};

type CartContextValue = {
  lines: CartLine[];
  favorites: string[];
  coupon: string | null;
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

const STORAGE_KEY = "saffron-cart-v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [coupon, setCoupon] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { lines?: CartLine[]; favorites?: string[]; coupon?: string | null };
      setLines(parsed.lines ?? []);
      setFavorites(parsed.favorites ?? []);
      setCoupon(parsed.coupon ?? null);
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, favorites, coupon }));
    } catch {
      /* storage unavailable */
    }
  }, [lines, favorites, coupon]);

  const add: CartContextValue["add"] = useCallback((item, qty = 1, options = []) => {
    const labels = options.map((o) => o.label);
    const optionsPrice = options.reduce((sum, o) => sum + o.price, 0);
    const key = `${item.id}::${labels.slice().sort().join("|")}`;
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l));
      }
      return [...prev, { key, itemId: item.id, qty, options: labels, optionsPrice }];
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setLines((prev) =>
      qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, qty } : l)),
    );
  }, []);

  const remove = useCallback((key: string) => setLines((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => {
    setLines([]);
    setCoupon(null);
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  }, []);

  const applyCoupon = useCallback((code: string) => {
    const normalized = code.trim().toUpperCase();
    if (coupons[normalized]) {
      setCoupon(normalized);
      return true;
    }
    return false;
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const subtotal = lines.reduce((sum, line) => {
      const item = menuItems.find((m) => m.id === line.itemId);
      if (!item) return sum;
      return sum + (item.price + line.optionsPrice) * line.qty;
    }, 0);
    const discount = coupon ? Math.round(subtotal * (coupons[coupon]?.off ?? 0)) : 0;
    const tax = Math.round((subtotal - discount) * 0.05);
    return {
      lines,
      favorites,
      coupon,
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
  }, [lines, favorites, coupon, add, setQty, remove, clear, toggleFavorite, applyCoupon]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}