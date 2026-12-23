"use client";

import { UtensilsCrossed } from "lucide-react";

export function PageLoader({
  title = "Loading TableTalk…",
  subtitle = "Preparing your experience",
  fullScreen = true,
}: {
  title?: string;
  subtitle?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center px-4 ${
        fullScreen ? "min-h-screen bg-background" : "min-h-[55vh]"
      }`}
    >
      <div className="surface-card flex w-full max-w-sm flex-col items-center rounded-3xl p-8 text-center shadow-[var(--shadow-lift)]">
        <div className="relative grid size-16 place-items-center rounded-2xl gradient-warm text-primary-foreground shadow-[var(--shadow-soft)]">
          <UtensilsCrossed className="size-7 animate-pulse" />
          <span className="absolute -inset-1 -z-10 animate-ping rounded-2xl bg-primary/20" />
        </div>
        <h2 className="mt-5 text-lg font-bold text-foreground">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
        <div className="mt-5 flex w-full flex-col gap-2">
          <div className="h-2 w-full animate-pulse rounded-full bg-surface-warm" />
          <div className="mx-auto h-2 w-2/3 animate-pulse rounded-full bg-surface" />
        </div>
      </div>
    </div>
  );
}

export function CardGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="surface-card animate-pulse rounded-3xl p-5">
          <div className="h-4 w-1/3 rounded-full bg-surface-warm" />
          <div className="mt-3 h-6 w-2/3 rounded-full bg-surface" />
          <div className="mt-4 h-3 w-full rounded-full bg-surface" />
          <div className="mt-2 h-3 w-4/5 rounded-full bg-surface" />
        </div>
      ))}
    </div>
  );
}

export function TableRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="surface-card overflow-hidden rounded-3xl">
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex animate-pulse items-center justify-between gap-4 px-5 py-4">
            <div className="space-y-2">
              <div className="h-4 w-32 rounded-full bg-surface-warm" />
              <div className="h-3 w-48 rounded-full bg-surface" />
            </div>
            <div className="h-6 w-20 rounded-full bg-surface-warm" />
          </div>
        ))}
      </div>
    </div>
  );
}
