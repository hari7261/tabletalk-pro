"use client";
import { useCallback, useState, useEffect, type FormEvent } from "react";
import { db, selectVenue } from "@/lib/venue";
import { toast } from "sonner";

type Plan = { name: string; monthly_inr: number; order_limit: number; table_limit: number };
type Branch = {
  restaurant_id: string;
  name: string;
  slug: string;
  active: boolean;
  owner: string;
  parent_id: string;
  plan: string;
  trial: boolean;
  expires_at: string;
  usage: number;
  tables: number;
} & Record<Feature, boolean>;
const flags = ["ordering", "kitchen", "feedback", "counter", "online"] as const;
type Feature = (typeof flags)[number];
type Dashboard = {
  plans: Plan[];
  venues: Branch[];
  history: {
    id: number;
    actor: string;
    action: string;
    entity: string;
    record_id: string;
    occurred_at: string;
  }[];
};
const card = "surface-card space-y-4 p-5";
const button = "rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50";
function Field({
  label,
  name,
  type = "text",
  initial,
}: {
  label: string;
  name: string;
  type?: string;
  initial?: string | number;
}) {
  return (
    <label className="block text-sm">
      {label}
      <input
        className="mt-1 block w-full rounded-xl border bg-background p-2"
        required={name !== "address"}
        name={name}
        type={type}
        defaultValue={initial}
        min={name === "price" ? 0 : 1}
        step={name === "price" ? 0.01 : undefined}
      />
    </label>
  );
}
export default function Platform() {
  const [data, setData] = useState<Dashboard>();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const run = useCallback(async (op: string, payload: Record<string, unknown> = {}) => {
    setBusy(true);
    setIssue("");
    try {
      const { data, error } = await db.rpc("tt_platform", { op, payload });
      if (error) throw Error(error.message);
      setData(data);
      if (op !== "list") toast.success("Saved");
    } catch (e) {
      setIssue(e instanceof Error ? e.message : "Could not load platform");
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    fetch("/api/razorpay/availability")
      .then((r) => r.json())
      .then((x) => setReady(x.enabled))
      .catch(() => setReady(false));
    run("list");
  }, [run]);
  const form = (op: string, id?: string) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const fields: any = Object.fromEntries(values);
    if (op === "features") for (const f of flags) fields[f] = values.has(f);
    if (op === "create") {
      fields.trial = values.has("trial");
      fields.parent = fields.parent || null;
    }
    run(op, { ...fields, id });
  };
  const venues = data?.venues || [];
  const plans = (plan?: string) => (
    <label className="block">
      Plan
      <select className="ml-2 rounded-lg border bg-card p-2" name="plan" defaultValue={plan}>
        {data?.plans.map((p) => (
          <option key={p.name} value={p.name}>
            {p.name} · ₹{p.monthly_inr}/mo
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Platform overview</h1>
        <button disabled={busy} onClick={() => run("list")}>
          Refresh
        </button>
      </header>
      {!ready && (
        <p role="status">
          Online payments unavailable. Check server payment configuration. Counter payments can still be
          enabled per location.
        </p>
      )}
      {issue && (
        <p role="alert" className="rounded-xl border border-red-400 p-3">
          {issue}
        </p>
      )}
      {data && (
        <fieldset disabled={busy} className="min-w-0 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["Locations", venues.length],
              ["Orders this month", venues.reduce((n, v) => n + v.usage, 0)],
              [
                "Active trials",
                venues.filter((v) => v.active && v.trial && Date.parse(v.expires_at) > Date.now()).length,
              ],
            ].map(([l, n]) => (
              <div className={card} key={l}>
                {l}
                <p className="text-3xl font-semibold">{n}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <details className={card}>
              <summary className="cursor-pointer font-bold">Register restaurant or branch</summary>
              <form onSubmit={form("create")} className="space-y-3">
                <Field label="Location name" name="name" />
                <Field label="Unique URL slug" name="slug" />
                <Field label="Address" name="address" />
                <Field label="Verified owner email" name="email" type="email" />
                <select
                  name="parent"
                  className="w-full rounded-lg border bg-background p-2"
                  aria-label="Parent restaurant"
                >
                  <option value="">Independent restaurant</option>
                  {venues
                    .filter((v) => !v.parent_id)
                    .map((v) => (
                      <option key={v.restaurant_id} value={v.restaurant_id}>
                        Branch of {v.name}
                      </option>
                    ))}
                </select>
                {plans()}
                <Field label="Tables" name="tables" type="number" initial={1} />
                <Field label="Access days" name="days" type="number" initial={14} />
                <label className="block">
                  <input name="trial" type="checkbox" defaultChecked /> Trial
                </label>
                <button className={button}>Create location</button>
              </form>
            </details>
            <details className={card}>
              <summary className="cursor-pointer font-bold">Subscription plans</summary>
              {data.plans.map((p) => (
                <p key={p.name}>
                  {p.name} · ₹{p.monthly_inr}/month · {p.table_limit} tables · {p.order_limit} orders/month
                </p>
              ))}
              <form onSubmit={form("plan")} className="space-y-3">
                <Field label="Plan name (use existing name to update all subscribers)" name="name" />
                <Field label="Monthly fee in INR" name="price" type="number" />
                <Field label="Table limit" name="tables" type="number" />
                <Field label="Monthly order limit" name="orders" type="number" />
                <button className={button}>Save plan</button>
              </form>
            </details>
          </div>
          <h2 className="text-xl font-bold">Restaurants and branches</h2>
          {venues.map((v) => (
            <article key={v.restaurant_id} className={card}>
              <div className="flex flex-wrap items-center gap-4">
                <div className="mr-auto">
                  <h3 className="text-lg font-bold">{v.name}</h3>
                  <p>
                    {venues.find((x) => x.restaurant_id === v.parent_id)?.name} / {v.slug} ·{" "}
                    {v.owner || "Owner unassigned"}
                  </p>
                </div>
                <button
                  className={button}
                  onClick={() => {
                    selectVenue(v.restaurant_id);
                    location.assign("/admin");
                  }}
                >
                  Open branch
                </button>
                <button
                  onClick={() => {
                    if (confirm((v.active ? "Suspend " : "Activate ") + v.name + "?"))
                      run("toggle", { id: v.restaurant_id, active: !v.active });
                  }}
                >
                  {v.active ? "Suspend" : "Activate"}
                </button>
              </div>
              <p>
                {!v.active
                  ? "Suspended"
                  : Date.parse(v.expires_at) <= Date.now()
                    ? "Expired"
                    : v.trial
                      ? "Trial"
                      : "Active"}{" "}
                · {v.plan} · {v.expires_at ? new Date(v.expires_at).toLocaleString() : "No expiry"} ·{" "}
                {v.tables} tables · {v.usage} orders this month
              </p>
              <form
                key={JSON.stringify(v)}
                className="flex flex-wrap items-center gap-4"
                onSubmit={form("features", v.restaurant_id)}
              >
                {flags.map((f) => (
                  <label key={f} className="capitalize">
                    <input name={f} type="checkbox" defaultChecked={v[f]} /> {f}
                  </label>
                ))}
                <button className="font-bold text-primary">Save access</button>
              </form>
              <details>
                <summary className="cursor-pointer">Renew subscription or change owner</summary>
                <form
                  className="my-4 flex flex-wrap items-end gap-3"
                  onSubmit={form("renew", v.restaurant_id)}
                >
                  {plans(v.plan)}
                  <Field name="days" type="number" label="Additional days" initial={30} />
                  <button className={button}>Record renewal</button>
                </form>
                <form className="flex flex-wrap items-end gap-3" onSubmit={form("owner", v.restaurant_id)}>
                  <Field name="email" type="email" label="New verified owner email" />
                  <button className={button}>Replace owner</button>
                </form>
              </details>
            </article>
          ))}
          <details className={card}>
            <summary className="cursor-pointer font-bold">Recent activity</summary>
            {data.history?.map((h) => (
              <p className="break-all text-sm" key={h.id}>
                {new Date(h.occurred_at).toLocaleString()} · {h.action} {h.entity} · {h.record_id} ·{" "}
                {h.actor || "System"}
              </p>
            ))}
          </details>
        </fieldset>
      )}
    </main>
  );
}
