"use client";
import { OwnerLogin, PasswordFields } from "./password";
import Link from "next/link";
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import {
  LayoutDashboard,
  Store,
  Layers,
  Receipt,
  History,
  Settings,
  UserRound,
  Plus,
  RefreshCw,
  LogOut,
  ArrowUpRight,
} from "lucide-react";
import {
  Brand,
  Drawer,
  Review,
  Summary,
  Volume,
  Breakdown,
  Entrance,
  DirectoryHeading,
  type Decision,
} from "./elements";
import { motion, MotionConfig } from "motion/react";
import { pages, type Section } from "./pages";
import { request } from "./request";
const icons = {
  overview: LayoutDashboard,
  restaurants: Store,
  plans: Layers,
  billing: Receipt,
  "audit-logs": History,
  settings: Settings,
};
const flags = ["ordering", "kitchen", "feedback", "counter", "online"] as const;
type Venue = {
  parent_blocked?: boolean;
  owner_locations?: string[];
  restaurant_id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  owner: string | null;
  owner_id: string | null;
  active: boolean;
  trial: boolean;
  expires_at: string | null;
  plan: string;
  usage: number;
  tables: number;
} & Record<(typeof flags)[number], boolean>;
type Entry = {
  id: string;
  kind: string;
  venue: string;
  parent: string;
  created: string;
  body: Record<string, string>;
};
type Data = {
  total?: number;
  paid?: number;
  billCount?: number;
  venues: Venue[];
  plans: {
    name: string;
    monthly_inr: number;
    table_limit: number;
    order_limit: number;
  }[];
  archived: string[];
  role: string;
  agents?: string[];
  uid: string;
  owner: boolean;
  rights: string[];
  records: Entry[];
  months: { month: string; orders: number }[];
  roles: { name: string; rights: string[] }[];
  users: { email: string; role: string }[];
  history: {
    id: number;
    occurred_at: string;
    actor: string;
    action: string;
    entity: string;
    record_id: string;
    detail: unknown;
  }[];
};
const money = (n: number) =>
  n.toLocaleString("en-IN", { style: "currency", currency: "INR" });
const date = (d: string | null) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "No expiry";
const state = (v: Venue) =>
  !v.active || v.parent_blocked
    ? "Suspended"
    : v.expires_at && Date.parse(v.expires_at) <= Date.now()
      ? "Expired"
      : v.trial
        ? "Trial"
        : "Active";
const url = (v: Venue) => "/platform/restaurants/" + v.restaurant_id;
function field(
  label: string,
  name: string,
  type = "text",
  value?: number | string,
) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required={name !== "address"}
        min={
          type === "number"
            ? ["price", "tax", "discount", "grace"].includes(name)
              ? 0
              : name === "amount"
                ? 0.01
                : 1
            : undefined
        }
        step={["price", "tax", "discount", "amount"].includes(name) ? 0.01 : 1}
      />
    </label>
  );
}
function choice(label: string, name: string, list: string[], initial?: string) {
  return (
    <label>
      {label}
      <select required name={name} defaultValue={initial}>
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
export default function Portal({
  parentId,
  initial,
  section: s,
  id,
}: {
  parentId?: string;
  initial: Data;
  section: Section;
  id?: string;
}) {
  const [data, set] = useState<Data | undefined>(initial),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [decision, decide] = useState<Decision>(),
    [search, filter] = useState(""),
    [ready, payment] = useState<boolean>(),
    [saved, success] = useState(""),
    [status, change] = useState("");
  const [tab, chooseTab] = useState("Overview");
  const [monthly, showMonths] = useState(false);
  const [page, go] = useState(0);
  const [filters, filterBy] = useState({ search: "", status: "" });
  const [health, report] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => success(""), 3500);
    return () => clearTimeout(timer);
  }, [saved]);
  useEffect(() => {
    if (error)
      document
        .querySelector(".credential-error")
        ?.scrollIntoView({ block: "center" });
  }, [error]);
  async function run(
    op: string,
    payload: object = {},
    nextPage = page,
    query = filters,
  ) {
    wait(true);
    fail("");
    success("");
    try {
      const result = await request(op, payload, {
        section: s,
        id,
        page: nextPage,
        ...query,
      });
      if (op === "provision-owner") {
        location.replace(
          payload && "parent" in payload && payload.parent
            ? "/platform/restaurants/" +
                ("parent" in payload ? payload.parent : "")
            : "/platform/restaurants",
        );
        return;
      }
      if (op === "change-owner-password") {
        success("Owner password changed");
        return;
      }
      if (op === "change-my-password") {
        location.replace("/platform/login");
        return;
      }
      if (op === "recover-owner") {
        success("Password reset requested");
        return;
      }
      if (op === "logout") {
        location.replace("/platform/login");
        return;
      }
      set(result);
      go(nextPage);
      filterBy(query);
      if (s === "settings")
        request("health")
          .then(report)
          .catch(() => report({ Checks: "Unavailable" }));
      if (op === "create")
        location.assign(
          payload && "parent" in payload && payload.parent
            ? "/platform/restaurants/" +
                ("parent" in payload ? payload.parent : "")
            : "/platform/restaurants",
        );
      if (op !== "list") success("Changes saved");
      if (op === "list" && s === "settings")
        fetch("/api/razorpay/availability")
          .then((r) => r.json())
          .then((x) => payment(x.enabled))
          .catch(() => payment(undefined));
    } catch (e) {
      fail(e instanceof Error ? e.message : "Request failed");
      if (op === "list") set(undefined);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (s === "settings") {
      request("health")
        .then(report)
        .catch(() => report({ Checks: "Unavailable" }));
      fetch("/api/razorpay/availability")
        .then((r) => r.json())
        .then((x) => payment(x.enabled))
        .catch(() => payment(undefined));
    }
    const check = () => {
      if (!document.hidden)
        request("session")
          .then((me) =>
            set((current) => {
              if (
                current &&
                (me.uid !== current.uid ||
                  JSON.stringify(me.rights) !== JSON.stringify(current.rights))
              )
                location.reload();
              return current;
            }),
          )
          .catch(() => location.replace("/platform/login"));
    };
    document.addEventListener("visibilitychange", check);
    const t = setInterval(check, 60000);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  if (!data)
    return (
      <main role="status">
        {error || "Loading platform…"}
        {error && <button onClick={() => run("list")}>Retry</button>}
      </main>
    );
  const d = data,
    vs = d.venues || [],
    records = d.records,
    can = (r: string) => !r || (r === "owner" ? d.owner : d.rights.includes(r));
  const rows = (kind: string) => records.filter((x) => x.kind === kind);
  const find = (key: string) => vs.find((v) => v.restaurant_id === key);
  const v = id ? find(id) : undefined;
  const submit =
    (op: string, extra: object = {}) =>
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget),
        a: Record<string, unknown> = Object.fromEntries(fd);
      if ("password" in a) {
        if (a.password !== a.confirm) {
          fail("Passwords do not match.");
          return;
        }
        if (
          String(a.password).trim().length < 12 ||
          new TextEncoder().encode(String(a.password)).length > 72
        ) {
          fail("Use at least 12 characters and at most 72 bytes.");
          return;
        }
        delete a.confirm;
        const form = e.currentTarget;
        if (op === "create") {
          a.parent = a.parent || null;
          a.trial = fd.has("trial");
          return decide({
            label: "Create " + a.name + " and a new login for " + a.email,
            apply: () => run("provision-owner", a),
          });
        }
        const label =
          op === "change-my-password"
            ? "Change your password and sign in again"
            : "Change the password for " +
              v?.owner +
              " across " +
              (extra as { count: number }).count +
              " location(s)";
        return decide({
          label,
          apply: () => {
            form.reset();
            run(op, { ...a, ...extra });
          },
        });
      }
      if (op === "features") for (const f of flags) a[f] = fd.has(f);
      if (op === "create") {
        a.parent = a.parent || null;
        a.trial = fd.has("trial");
      }

      if (a.publish) a.publish = new Date(String(a.publish)).toISOString();
      const actions: Record<string, string> = {
        owner: "Transfer ownership",
        payment: "Record payment",
        renew: "Renew subscription",
        assign: "Assign platform role",
        role: "Save permissions",
        announce: "Schedule announcement",
        invoice: "Issue invoice",
      };
      if (actions[op]) {
        const target =
          find(String(a.id || id))?.name ||
          a.email ||
          a.name ||
          (op === "announce" ? "all locations" : "this invoice");
        return decide({
          label:
            actions[op] +
            " for " +
            target +
            (a.amount ? " · ₹" + a.amount : ""),
          apply: () => run(op, { ...a, ...extra }),
        });
      }
      run(op, { ...a, ...extra });
    };
  const locationField = (parent = false, all = false) => (
    <label>
      {parent ? "Parent restaurant" : "Location"}
      <select
        defaultValue={parent ? parentId : undefined}
        name={parent ? "parent" : "id"}
        required={!parent && !all}
      >
        {(parent || all) && (
          <option value="">
            {parent ? "Independent restaurant" : "All locations"}
          </option>
        )}
        {vs
          .filter((x) => !parent || !x.parent_id)
          .map((x) => (
            <option key={x.restaurant_id} value={x.restaurant_id}>
              {x.name} · {x.slug}
            </option>
          ))}
      </select>
    </label>
  );
  const plan = (initial?: string) =>
    choice(
      "Plan",
      "plan",
      d.plans.filter((p) => !d.archived.includes(p.name)).map((p) => p.name),
      initial,
    );
  const features = (x: Venue) => (
    <form
      key={JSON.stringify(x)}
      onSubmit={submit("features", { id: x.restaurant_id })}
    >
      <h2>Feature access</h2>
      {flags.map((f) => (
        <label key={f} className="check">
          <input type="checkbox" name={f} defaultChecked={x[f]} />
          {
            {
              ordering: "QR ordering",
              kitchen: "Kitchen display",
              feedback: "Customer feedback",
              counter: "Counter payments",
              online: "Online payments",
            }[f]
          }
        </label>
      ))}
      <button>Save access</button>
    </form>
  );
  const renew = (x: Venue) => (
    <form key={x.plan} onSubmit={submit("renew", { id: x.restaurant_id })}>
      <h2>Renew subscription</h2>
      {plan(x.plan)}
      {field("Additional days", "days", "number", 30)}
      {field("Grace days", "grace", "number", 0)}
      <p>Records access only. No automatic charge.</p>
      <button>Record renewal</button>
    </form>
  );
  const pager = (more: boolean) =>
    page > 0 || more ? (
      <div className="tools">
        <button
          disabled={page === 0}
          className="light"
          onClick={() => run("list", {}, page - 1)}
        >
          Previous
        </button>
        <span>Page {page + 1}</span>
        <button
          disabled={!more}
          className="light"
          onClick={() => run("list", {}, page + 1)}
        >
          Next
        </button>
      </div>
    ) : null;
  const directory = (items: Venue[]) => (
    <article className="directory">
      {!!items.length && (
        <div className="line labels">
          <span>Location & plan</span>
          <span>Orders & expiry</span>
          <span>Status</span>
        </div>
      )}
      {!items.length && <p>No matching locations.</p>}
      {items.map((x) => (
        <Link
          prefetch={false}
          key={x.restaurant_id}
          className="line"
          href={url(x)}
        >
          <span>
            <b>{x.name}</b>
            <small>
              {x.slug} · {x.plan}
            </small>
          </span>
          <span>
            {x.usage} orders<small>{date(x.expires_at)}</small>
          </span>
          <em data-state={state(x)}>{state(x)}</em>
          <ArrowUpRight size={16} />
        </Link>
      ))}
    </article>
  );
  const invoices = rows("invoice"),
    paid = (x: Entry) =>
      rows("payment")
        .filter((a) => a.parent === x.id)
        .reduce((n, a) => n + Number(a.body.amount), 0);
  const thread = (x: Entry) =>
    records.filter((a) => a.parent === x.id).reverse();
  const stats = [
    ["Restaurants", vs.filter((x) => !x.parent_id).length],
    ["Branches", vs.filter((x) => x.parent_id).length],
    ["Monthly orders", vs.reduce((n, x) => n + x.usage, 0)],
    ["Active trials", vs.filter((x) => state(x) === "Trial").length],
  ];
  const notice = (x: Entry) => (
    <div key={x.id} className="item">
      <small>
        {x.kind} · {new Date(x.created).toLocaleString()}
      </small>
      {x.body.message}
    </div>
  );
  const action = (label: string, op: string, args: object) => (
    <button
      className="light"
      onClick={() => decide({ label, apply: () => run(op, args) })}
    >
      {label}
    </button>
  );
  let body: ReactNode;
  const historyList = (
    <>
      <article>
        {!d.history?.length && <p>No activity recorded.</p>}
        {d.history?.slice(0, 25).map((h) => (
          <details key={h.id}>
            <summary>
              {h.entity} · {h.action} ·{" "}
              {new Date(h.occurred_at).toLocaleString()}
            </summary>
            <small>
              {h.actor || "System"} · {h.record_id}
            </small>
            {h.detail != null && (
              <pre className="whitespace-pre-wrap break-words">
                {JSON.stringify(h.detail, null, 2)}
              </pre>
            )}
          </details>
        ))}
      </article>
      {pager(d.history?.length > 25)}
    </>
  );
  const statements = (
    <>
      {!invoices.length && <p>No invoices recorded.</p>}
      {invoices.map((x) => (
        <article key={x.id}>
          <h2>
            {find(x.venue)?.name} · {money(Number(x.body.amount))}
          </h2>
          <small>
            Invoice {x.id} · Due {x.body.due} · Subtotal {x.body.subtotal} ·
            Discount {x.body.discount || 0} · Tax {x.body.tax || 0}%
          </small>
          {notice(x)}
          {thread(x).map((a) => (
            <div key={a.id}>
              {money(Number(a.body.amount))}
              {notice(a)}
            </div>
          ))}
          <b>Balance {money(Number(x.body.amount) - paid(x))}</b>
          {s === "billing" && Number(x.body.amount) > paid(x) && (
            <form onSubmit={submit("payment", { parent: x.id })}>
              {field("Received INR", "amount", "number")}
              {field("Payment reference", "message")}
              <button>Record payment</button>
            </form>
          )}
        </article>
      ))}
      {pager((page + 1) * 25 < (d.billCount ?? 0))}
    </>
  );
  if (id) {
    if (!v)
      body = (
        <article>
          Location unavailable.{" "}
          <Link href="/platform/restaurants">Restaurants</Link>
        </article>
      );
    else {
      const tabs = [
        "Overview",
        ...(can("locations") ? ["Owner"] : []),
        ...(!v.parent_id ? ["Branches"] : []),
        ...(can("renew") ? ["Subscription"] : []),
        ...(can("features") ? ["Features"] : []),
        ...(can("billing") ? ["Payments"] : []),
        ...(can("audit") ? ["Activity"] : []),
      ];
      body = (
        <>
          <div className="tabs detail-tabs">
            {tabs.map((key) => (
              <button
                key={key}
                aria-pressed={tab === key}
                onClick={() => {
                  chooseTab(key);
                  if (page) run("list", {}, 0);
                }}
              >
                {key}
                {tab === key && <motion.span layoutId="active-section" />}
              </button>
            ))}
          </div>
          {tab === "Overview" && (
            <article>
              <em data-state={state(v)}>{state(v)}</em>
              <h2>{v.name}</h2>
              {v.parent_blocked && (
                <p role="status">
                  The parent restaurant is suspended. This branch cannot operate
                  until the parent is active.
                </p>
              )}
              <p>
                {v.owner || "Owner details restricted"} ·{" "}
                <a
                  href={`/${v.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: "underline" }}
                >
                  /{v.slug}
                </a>{" "}
                · {v.plan} · {date(v.expires_at)}
              </p>
              <p>
                {v.tables} tables · {v.usage} orders this month
              </p>
              {v.parent_id && (
                <Link
                  prefetch={false}
                  href={"/platform/restaurants/" + v.parent_id}
                >
                  Parent restaurant
                </Link>
              )}
              {can("locations") &&
                action(
                  (v.active ? "Suspend " : "Activate ") +
                    v.name +
                    (!v.parent_id && vs.length > 1
                      ? " and update access for its branches"
                      : ""),
                  "toggle",
                  {
                    id,
                    active: !v.active,
                  },
                )}
            </article>
          )}
          {tab === "Owner" && can("locations") && (
            <div className="grid2">
              {" "}
              {d.owner && v.owner && v.owner_id && (
                <article>
                  <h2>Owner password</h2>
                  {v.owner_id !== d.uid && (
                    <form
                      onSubmit={submit("change-owner-password", {
                        id,
                        expectedOwner: v.owner_id,
                        count: v.owner_locations?.length ?? 1,
                      })}
                    >
                      <p>
                        This changes the login for{" "}
                        {(v.owner_locations ?? [v.name]).join(", ")} .
                      </p>
                      <PasswordFields />
                      <button>Change owner password</button>
                    </form>
                  )}
                  <p>
                    Send a reset link to {v.owner}. The owner chooses the new
                    password for all locations using this account.
                  </p>
                  <button
                    className="light"
                    onClick={() =>
                      decide({
                        label:
                          "Send a password reset link to " +
                          v.owner +
                          " for " +
                          v.name,
                        apply: () =>
                          run("recover-owner", {
                            id,
                            expectedOwner: v.owner_id,
                          }),
                      })
                    }
                  >
                    Send reset link
                  </button>
                </article>
              )}
              {can("locations") && (
                <form onSubmit={submit("owner", { id })}>
                  <h2>Transfer ownership</h2>
                  {field("Verified email", "email", "email")}
                  <button>Replace owner</button>
                </form>
              )}
            </div>
          )}
          {tab === "Branches" && !v.parent_id && (
            <>
              {can("locations") && (
                <Link
                  className="cta"
                  href={"/platform/restaurants/new?parent=" + v.restaurant_id}
                >
                  Add branch
                </Link>
              )}
              {directory(vs.filter((x) => x.parent_id === id))}
            </>
          )}
          {tab === "Subscription" && can("renew") && renew(v)}
          {tab === "Features" && can("features") && features(v)}
          {tab === "Payments" && can("billing") && statements}
          {tab === "Activity" && can("audit") && historyList}
        </>
      );
    }
  } else
    switch (s) {
      case "overview":
        body = (
          <>
            <Summary
              stats={stats}
              payments={can("billing") ? money(Number(d.paid ?? 0)) : undefined}
            />
            {can("analytics") && (
              <div className="tools">
                <button className="light" onClick={() => showMonths(!monthly)}>
                  {monthly ? "View locations" : "View monthly orders"}
                </button>
              </div>
            )}
            <div className="grid2">
              <Volume
                monthly={monthly}
                items={
                  monthly
                    ? d.months.map((m) => [m.month, m.orders])
                    : [...vs]
                        .sort((a, b) => b.usage - a.usage)
                        .slice(0, 6)
                        .map((x) => [
                          vs.some(
                            (other) =>
                              other.restaurant_id !== x.restaurant_id &&
                              other.name === x.name,
                          )
                            ? x.name + " · " + x.slug
                            : x.name,
                          x.usage,
                        ])
                }
              />
              <Breakdown
                counts={["Active", "Trial", "Expired", "Suspended"].map(
                  (k) => vs.filter((x) => state(x) === k).length,
                )}
              />
            </div>
            <DirectoryHeading>
              {directory(vs)}
              {directory(
                vs
                  .filter(
                    (x) => x.active && x.expires_at && state(x) !== "Expired",
                  )
                  .sort(
                    (a, b) =>
                      Date.parse(a.expires_at!) - Date.parse(b.expires_at!),
                  )
                  .slice(0, 6),
              )}
            </DirectoryHeading>
          </>
        );
        break;
      case "restaurants":
        body = (
          <>
            <form
              className="tools"
              onSubmit={(e) => {
                e.preventDefault();
                run("list", {}, 0, { search: search.trim(), status });
              }}
            >
              <input
                aria-label="Search locations"
                placeholder="Search restaurants and branches"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
              <select
                aria-label="Status"
                value={status}
                onChange={(e) => change(e.target.value)}
              >
                <option value="">All statuses</option>
                {["Trial", "Active", "Expired", "Suspended"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <button>Search</button>
            </form>
            {directory(vs)}
            {pager((page + 1) * 25 < (d.total ?? 0))}
          </>
        );
        break;
      case "new":
        body = (
          <form onSubmit={submit("create")}>
            <h2>Business details</h2>
            <div className="grid2">
              {field("Location name", "name")}
              {field("URL slug", "slug")}
              {field("Address", "address")}
              {!d.owner && field("Verified owner email", "email", "email")}
              {locationField(true)}
              {plan()}
              {field("Tables", "tables", "number", 1)}
              {field("Access days", "days", "number", 14)}
            </div>
            <label className="check">
              <input type="checkbox" name="trial" defaultChecked />
              Trial
            </label>
            {d.owner && <OwnerLogin />}
            <button>Create location</button>
          </form>
        );
        break;
      case "plans":
        body = (
          <div className="grid2">
            <form onSubmit={submit("plan")}>
              <h2>Publish a new plan</h2>
              <p>
                Use a new name for revised terms. Existing subscribers retain
                their plan.
              </p>
              {field("Plan name", "name")}
              {field("Monthly fee (INR)", "price", "number")}
              {field("Tables", "tables", "number")}
              {field("Monthly orders", "orders", "number")}
              <button>Publish plan</button>
            </form>
            <div>
              {d.plans.map((x) => (
                <article key={x.name}>
                  <h2>{x.name}</h2>
                  {money(x.monthly_inr)} / month
                  <p>
                    {x.table_limit} tables · {x.order_limit} orders
                  </p>
                  {action(
                    d.archived.includes(x.name) ? "Restore" : "Archive",
                    "archive",
                    { name: x.name, archive: !d.archived.includes(x.name) },
                  )}
                </article>
              ))}
            </div>
          </div>
        );
        break;
      case "billing":
        body = (
          <>
            <form onSubmit={submit("invoice")}>
              <h2>Subscription invoice</h2>
              <div className="grid2">
                {locationField()}
                {field("Description", "message")}
                {field("Subtotal INR", "amount", "number")}
                {field("Discount INR", "discount", "number", 0)}
                {field("Tax (%)", "tax", "number", 0)}
                {field("Due date", "due", "date")}
              </div>
              <button>Issue invoice</button>
            </form>
            {statements}
            <button onClick={() => window.print()}>Print statement</button>
          </>
        );
        break;
      case "audit-logs":
        body = historyList;
        break;
      case "settings":
        body = (
          <>
            <article>
              <h2>Connection checks</h2>
              {Object.entries(health).map(([name, value]) => (
                <div className="item" key={name}>
                  {name} <b>{value}</b>
                </div>
              ))}
              Razorpay configuration ·{" "}
              {ready === undefined
                ? "Unknown"
                : ready
                  ? "Present"
                  : "Incomplete"}
            </article>
            <form onSubmit={submit("settings")}>
              {field(
                "Platform support email",
                "message",
                "email",
                rows("settings")[0]?.body.message,
              )}
              <button>Save contact</button>
            </form>
          </>
        );
        break;
      case "profile":
        body = (
          <article>
            <h2>{d.role}</h2>
            {d.uid}
            <p>{d.rights.join(" · ")}</p>
            <p>{rows("settings")[0]?.body.message}</p>
            <form onSubmit={submit("change-my-password")}>
              <h2>Change my password</h2>
              <PasswordFields current />
              <button>Change password and sign out</button>
            </form>
          </article>
        );
        break;
    }
  const navigation = (
    <>
      <Brand />
      <nav>
        {(Object.keys(icons) as (keyof typeof icons)[])
          .filter((k) => can(pages[k][1]))
          .map((k) => {
            const Icon = icons[k];
            return (
              <Link
                key={k}
                prefetch={false}
                aria-current={
                  k === (s === "new" ? "restaurants" : s) ? "page" : undefined
                }
                href={k === "overview" ? "/platform" : "/platform/" + k}
              >
                <Icon size={17} />
                {pages[k][0]}
              </Link>
            );
          })}
      </nav>
    </>
  );
  return (
    <MotionConfig reducedMotion="user">
      <div className="frame">
        <aside>{navigation}</aside>
        <main>
          <header>
            <Drawer>{navigation}</Drawer>
            <span>Super Admin</span>
            <button
              className="light"
              aria-label="Refresh"
              disabled={busy}
              onClick={() => run("list")}
            >
              <motion.div
                animate={{ rotate: busy ? 360 : 0 }}
                transition={{ duration: 0.5 }}
              >
                <RefreshCw size={16} />
              </motion.div>
            </button>
            <details className="account">
              <summary className="profile">
                <UserRound size={17} />
                {d.role} ▾
              </summary>
              <div>
                <Link prefetch={false} href="/platform/profile">
                  My profile
                </Link>
                <button className="light" onClick={() => run("logout")}>
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            </details>
          </header>
          <div className="title">
            <h1>{v?.name || pages[s][0]}</h1>
            {can("locations") &&
              !id &&
              ["overview", "restaurants"].includes(s) && (
                <Link
                  prefetch={false}
                  className="cta"
                  href="/platform/restaurants/new"
                >
                  <Plus size={17} /> Add location
                </Link>
              )}
          </div>
          {error && (
            <p className="credential-error" role="alert">
              {error}
            </p>
          )}
          {saved && (
            <motion.p
              role="status"
              className="receipt-toast"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              {saved}
            </motion.p>
          )}
          <Entrance>
            <fieldset disabled={busy}>{body}</fieldset>
          </Entrance>
          <Review decision={decision} clear={() => decide(undefined)} />
        </main>
      </div>
    </MotionConfig>
  );
}
