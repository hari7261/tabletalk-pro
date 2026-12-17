import { redirect } from "next/navigation";
import { dashboard } from "./server";
import Portal from "./portal";
import { pages, type Section } from "./pages";
export default async function Gate({
  section,
  id,
}: {
  section: Section;
  id?: string;
}) {
  const me = await dashboard();
  if (!me) redirect("/platform/login");
  const permission = pages[section][1];
  if (
    permission &&
    !(permission === "owner" ? me.owner : me.rights.includes(permission))
  )
    return (
      <main>
        Access denied. <a href="/platform">Return to overview</a>
      </main>
    );
  // Keep unrelated audit entries, tickets and invoices out of the page payload.
  const kinds: Record<string, string[]> = {
    billing: ["invoice", "payment"],
    overview: ["invoice", "payment"],
    analytics: ["invoice", "payment"],
    support: ["ticket", "reply", "note", "status", "delegate"],
    announcements: ["announce"],
    settings: ["settings"],
    profile: ["settings"],
  };
  const initial = {
    ...me,
    records: me.records.filter((entry: { kind: string }) =>
      kinds[section]?.includes(entry.kind),
    ),
    history: section === "audit-logs" ? me.history : [],
    months: section === "analytics" ? me.months : [],
    users: section === "users" ? me.users : [],
    roles: ["users", "roles"].includes(section) ? me.roles : [],
    agents: section === "support" ? me.agents : [],
  };
  return (
    <Portal
      key={section + id + me.uid}
      initial={initial}
      section={section}
      id={id}
    />
  );
}
