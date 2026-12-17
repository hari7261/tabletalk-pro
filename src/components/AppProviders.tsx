"use client";
import { usePathname } from "next/navigation";
import { AuthProvider } from "@/lib/auth-store";
import { CustomerEntry } from "./CustomerEntry";
import { CartProvider } from "@/lib/cart-store";
import { Toaster } from "@/components/ui/sonner";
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
    return <>{children}</>;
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
