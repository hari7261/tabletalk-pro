"use client";
import { useState, useEffect } from "react";
import { db } from "@/lib/venue";
type Item = {
  id: string;
  parent: string;
  kind: string;
  message: string;
  created: string;
};
export default function StaffInbox({ r }: { r: string }) {
  const [items, set] = useState<Item[]>([]),
    [contact, email] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    db.rpc("tt_inbox", { r }).then(
      ({ data }: { data: { items: Item[]; contact: string } | null }) => {
        if (live && data) {
          set(data.items);
          email(data.contact);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [r]);
  const form = (ticket?: string) => (
    <form
      className="my-3 grid gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        const { data, error } = await db.rpc("tt_inbox", {
          r,
          message: new FormData(f).get("message"),
          ticket: ticket || null,
        });
        if (error) return fail(error.message);
        fail("");
        f.reset();
        set(data.items);
      }}
    >
      <input
        required
        maxLength={2000}
        className="w-full rounded-xl border bg-card p-3"
        name="message"
        aria-label={ticket ? "Reply" : "New issue"}
        placeholder={ticket ? "Reply" : "Describe an issue"}
      />
      <button className="justify-self-start rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
        {ticket ? "Reply" : "Open ticket"}
      </button>
    </form>
  );
  return (
    <section className="min-w-0 break-words border-t pt-5">
      <h2 className="font-semibold">Support & updates</h2>
      {contact}
      {form()}
      {error && <p role="alert">{error}</p>}
      {items
        .filter((x) => !x.parent)
        .map((x) => (
          <div key={x.id} className="border-t p-2">
            <b>{x.kind}</b> · {x.message}
            {items
              .filter((a) => a.parent === x.id)
              .reverse()
              .map((a) => (
                <p key={a.id}>
                  {a.kind} · {a.message}
                </p>
              ))}
            {x.kind === "ticket" && form(x.id)}
          </div>
        ))}
    </section>
  );
}
