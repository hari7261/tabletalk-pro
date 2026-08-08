import type { Metadata } from "next";
import "@/styles.css";
import { AuthProvider } from "@/lib/auth-store";
import { CartProvider } from "@/lib/cart-store";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Saffron OS — QR Scan & Order for Restaurants",
  description: "Contactless QR dine-in ordering, live kitchen tracking and a full restaurant dashboard.",
  authors: [{ name: "Saffron OS" }],
  openGraph: {
    title: "Saffron OS — QR Scan & Order for Restaurants",
    description: "Contactless QR dine-in ordering, live kitchen tracking and a full restaurant dashboard.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <AuthProvider>
          <CartProvider>
            {children}
            <Toaster position="top-center" richColors />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
