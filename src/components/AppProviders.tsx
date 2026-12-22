"use client";
import { usePathname } from "next/navigation";
import { AuthProvider } from "@/lib/auth-store";
import { CustomerEntry } from "./CustomerEntry";
import { CartProvider } from "@/lib/cart-store";
import { Toaster } from "@/components/ui/sonner";

const RESERVED_ROOTS = new Set([
  "",
  "admin",
  "api",
  "cart",
  "checkout",
  "item",
  "kds",
  "menu",
  "orders",
  "platform",
  "profile",
  "r",
  "reset-password",
  "track",
]);

function isDirectRestaurantPath(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  return parts.length === 1 && !RESERVED_ROOTS.has(parts[0].toLowerCase());
}

export default function AppProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const path = usePathname();
  if (
    path.startsWith("/r/") ||
    path === "/reset-password" ||
    path === "/platform" ||
    path.startsWith("/platform/")
  )
    return (
      <>
        {children}
        <Toaster position="top-center" richColors />
      </>
    );
  if (isDirectRestaurantPath(path))
    return (
      <>
        {children}
        <Toaster position="top-center" richColors />
      </>
    );
  if (/^\/(admin|kds)(\/|$)/.test(path))
    return (
      <AuthProvider staff>
        {children}
        <Toaster position="top-center" richColors />
      </AuthProvider>
    );
  return (
    <AuthProvider>
      <CustomerEntry>
        <CartProvider>
          {children}
          <Toaster position="top-center" richColors />
        </CartProvider>
      </CustomerEntry>
    </AuthProvider>
  );
}
