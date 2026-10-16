import type { Metadata } from "next";
import "@/styles.css";
import { AuthProvider } from "@/lib/auth-store";
import { CartProvider } from "@/lib/cart-store";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "TableTalk Pro — Smart QR Scan & Dine-In Ordering",
  description: "Contactless QR dine-in ordering, live kitchen display, stock management, and real-time customer feedback.",
  authors: [{ name: "TableTalk Pro" }],
  openGraph: {
    title: "TableTalk Pro — Smart QR Scan & Dine-In Ordering",
    description: "Contactless QR dine-in ordering, live kitchen display, stock management, and real-time customer feedback.",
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
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,400&family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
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
