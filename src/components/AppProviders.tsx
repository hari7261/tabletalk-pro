"use client";
import { usePathname } from "next/navigation";
import { AuthProvider } from "@/lib/auth-store";
import { CartProvider } from "@/lib/cart-store";
import { Toaster } from "@/components/ui/sonner";
export default function AppProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const path = usePathname();
  if (path === "/platform" || path.startsWith("/platform/"))
    return <>{children}</>;
  return (
    <AuthProvider>
      <CartProvider>
        {children}
        <Toaster position="top-center" richColors />
      </CartProvider>
    </AuthProvider>
  );
}
