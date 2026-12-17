"use client";

import { useParams, useRouter } from "next/navigation";
import { QrCode, AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { resolveTableContext } from "@/lib/services/restaurant";

export default function QRTableEntryPage() {
  const params = useParams();
  const restaurantSlug = params.restaurantSlug as string;
  const tableToken = params.tableToken as string;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    sessionStorage.removeItem("tt-venue");
    sessionStorage.removeItem("active_table_number");
    resolveTableContext(restaurantSlug, tableToken).then((res) => {
      if (!mounted) return;
      if (res.valid && res.restaurant && res.tableNumber) {
        sessionStorage.setItem("tt-venue",res.restaurant.id!);
        sessionStorage.setItem("active_table_number", res.tableNumber);
        toast.success(`Welcome to ${res.restaurant.name}!`, {
          description: `Seated at Table ${res.tableNumber}. Opening menu...`,
        });
        window.location.assign(`/menu?table=${encodeURIComponent(res.tableNumber)}`);
      } else {
        setError(res.error || "Invalid or expired QR code.");
      }
    });

    return () => {
      mounted = false;
    };
  }, [restaurantSlug, tableToken, router]);

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <div className="surface-card w-full max-w-md p-8">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertTriangle className="size-8" />
          </div>
          <h1 className="mt-4 text-xl font-bold">Invalid QR Code</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <div className="surface-card w-full max-w-md p-8 animate-[var(--animate-fade-up)]">
        <div className="mx-auto grid size-20 place-items-center rounded-3xl gradient-warm text-primary-foreground shadow-[var(--shadow-lift)]">
          <QrCode className="size-10" />
        </div>
        <h1 className="mt-6 text-2xl font-bold">Verifying Table QR...</h1>
        <p className="mt-2 text-xs text-muted-foreground">Resolving restaurant context and table session...</p>
      </div>
    </main>
  );
}


