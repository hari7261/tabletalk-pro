"use client";
import { motion, useReducedMotion } from "motion/react";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Alert from "@radix-ui/react-alert-dialog";
export function Dish() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 190 130"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 93h162l-15 11H29zM27 86c4-70 132-70 136 0ZM86 34c-9-19 26-19 18 0M44 72q6-15 22-21M72 48l5-2M52 112h87M83 120h24" />
      <path
        strokeWidth="2"
        d="M35 29v20m-10-10h20m98-26v23m-11-11h22m13 22v12m-6-6h12M11 66v10m-5-5h10"
      />
    </svg>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <Dish />
      TableTalk<span>Pro</span>
    </div>
  );
}
export function Entrance({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={false}
      animate={
        reduce ? { opacity: 1, y: 0 } : { opacity: [0.75, 1], y: [7, 0] }
      }
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
export function Drawer({ children }: { children: ReactNode }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="mobile ghost" aria-label="Toggle navigation">
        <Menu size={22} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="tt-shade" />
        <Dialog.Content className="console drawer" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Platform navigation</Dialog.Title>
          <Dialog.Close className="ghost dismiss" aria-label="Close navigation">
            <X size={20} />
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export type Decision = { label: string; apply: () => void };
export function Review({
  decision,
  clear,
}: {
  decision?: Decision;
  clear: () => void;
}) {
  return (
    <Alert.Root
      open={!!decision}
      onOpenChange={(v) => {
        if (!v) clear();
      }}
    >
      <Alert.Portal>
        <Alert.Overlay className="tt-shade" />
        <Alert.Content className="console review">
          <Alert.Title>Confirm change</Alert.Title>
          <Alert.Description>{decision?.label}?</Alert.Description>
          <div className="tools">
            <Alert.Cancel className="light">Cancel</Alert.Cancel>
            <Alert.Action onClick={decision?.apply}>Confirm</Alert.Action>
          </div>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  );
}
export function Volume({
  items,
  monthly,
}: {
  items: [string, number][];
  monthly: boolean;
}) {
  const max = Math.max(1, ...items.map((x) => x[1])),
    reduce = useReducedMotion();
  return (
    <article className="volume">
      <h2>{monthly ? "Orders by month" : "Orders by location"}</h2>
      {!items.length && <p>No orders recorded.</p>}
      {items.map(([label, n]) => (
        <div className="bar" key={label}>
          <span>{label}</span>
          <b>{n.toLocaleString("en-IN")}</b>
          <div className="track">
            <motion.div
              initial={false}
              animate={{ scaleX: reduce ? n / max : [0, n / max] }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
        </div>
      ))}
    </article>
  );
}
export function Summary({
  stats,
  payments,
}: {
  stats: (string | number)[][];
  payments?: string;
}) {
  return (
    <div className="metrics">
      <section>
        <div>
          Orders this month
          <strong>{stats[2][1].toLocaleString("en-IN")}</strong>
        </div>
        <Dish />
      </section>
      <dl>
        {[
          stats[0],
          stats[1],
          stats[3],
          ...(payments ? [["Payments recorded", payments]] : []),
        ].map(([key, n]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{n.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
export function Breakdown({ counts }: { counts: number[] }) {
  const names = ["Active", "Trial", "Expired", "Suspended"];
  const sum = counts.reduce((a, b) => a + b, 0);
  const reduce = useReducedMotion();
  return (
    <article>
      <h2>Subscriptions</h2>
      <div className="breakdown">
        <div className="subscription-ring">
          <svg aria-hidden="true" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="43" stroke="#ede6dc" />
            {counts.map((n, i) =>
              n ? (
                <motion.circle
                  key={i}
                  className={"tone" + i}
                  cx="50"
                  cy="50"
                  r="43"
                  pathLength={100}
                  strokeDasharray={
                    Math.max(0.1, (100 * n) / sum - (n === sum ? 0 : 1)) +
                    " 100"
                  }
                  strokeDashoffset={
                    (-100 * counts.slice(0, i).reduce((a, b) => a + b, 0)) / sum
                  }
                  initial={false}
                  animate={{ opacity: reduce ? 1 : [0, 1] }}
                  transition={{ delay: i * 0.06 }}
                />
              ) : null,
            )}
          </svg>
          <strong>
            {sum}
            <small>Locations</small>
          </strong>
        </div>
        <dl>
          {names.map((n, i) => (
            <div key={n}>
              <dt>
                <i className={"tone" + i} />
                {n}
              </dt>
              <dd>{counts[i]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}
export function DirectoryHeading({ children }: { children: ReactNode }) {
  const [tab, set] = useState(0);
  const panels = Array.isArray(children) ? children : [children];
  return (
    <div>
      <div className="tabs">
        {["Locations", "Upcoming renewals"].map((label, i) => (
          <button key={label} aria-pressed={tab === i} onClick={() => set(i)}>
            {label}
            {tab === i && <motion.span layoutId="directory-tab" />}
          </button>
        ))}
      </div>
      <Entrance key={tab}>{panels[tab]}</Entrance>
    </div>
  );
}
