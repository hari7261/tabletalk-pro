"use client";
import { useEffect, useState, type ReactNode } from "react";
import { db, selectVenue } from "@/lib/venue";
import { QrCode } from "lucide-react";
import { usePathname } from "next/navigation";

export function CustomerEntry({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [ready, set] = useState<boolean>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    set(!!sessionStorage.getItem("tt-venue"));
  }, []);
  if (ready === undefined)
    return (
      <main className="p-8" role="status">
        Opening TableTalk…
      </main>
    );
  if (ready || /^\/(profile|orders)(\/|$)/.test(path)) return <>{children}</>;
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <QrCode className="mb-5 size-10 text-primary" />
      <h1 className="text-3xl font-bold">Choose your restaurant</h1>
      <p className="my-4 text-muted-foreground">
        Scan the QR code on your table, open your restaurant’s direct link
        (for example, <strong>/your-restaurant</strong>), or enter its short
        name below.
      </p>
      <form
        className="surface-card grid gap-4 p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const slug = String(new FormData(e.currentTarget).get("slug"))
            .trim()
            .toLowerCase();
          wait(true);
          fail("");
          try {
            const { data, error } = await db
              .from("restaurants")
              .select("id")
              .eq("slug", slug)
              .maybeSingle();
            if (error) throw error;
            if (!data) {
              fail(
                "Restaurant unavailable. Check the slug or scan your table code.",
              );
              return;
            }
            selectVenue(data.id);
            location.replace("/");
          } catch {
            fail("Could not check the restaurant. Please try again.");
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Restaurant slug
          <input
            name="slug"
            className="mt-2 w-full rounded-xl border bg-background p-3"
            autoCapitalize="none"
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button
          disabled={busy}
          className="rounded-full bg-primary p-3 font-bold text-primary-foreground"
        >
          {busy ? "Checking…" : "Continue"}
        </button>
      </form>
    </main>
  );
}
