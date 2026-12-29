export const checkoutWindow = 120_000;
export function remainingSeconds(created: string, now = Date.now()) {
  const age = now - Date.parse(created);
  if (!Number.isFinite(age)) throw Error("Invalid checkout time");
  return Math.max(0, Math.min(120, Math.floor((checkoutWindow - age) / 1000)));
}
export function expired(created: string, now = Date.now()) {
  return now - Date.parse(created) >= checkoutWindow;
}

// A created payment can still turn into a debit. Only an empty provider
// collection or an entirely failed set of attempts can release checkout.
export function classify(
  list: {
    items?: { status: string; order_id: string; id: string }[];
    count?: number;
  },
  id: string,
  overdue: boolean,
) {
  if (
    !Array.isArray(list?.items) ||
    list.count !== list.items.length ||
    list.items.some((p) => !p?.id || p.order_id !== id)
  )
    throw Error("Incomplete payment result");
  const items = list.items;
  if (items.some((p) => p.status === "captured")) return "captured";
  if (items.some((p) => p.status === "authorized")) return "authorized";
  if (items.some((p) => p.status !== "failed")) return "pending";
  if (items.length) return "failed";
  return overdue ? "expired" : "unattempted";
}
