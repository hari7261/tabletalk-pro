import { redirect } from "next/navigation";
import { dashboard } from "./server";
import Portal from "./portal";
import { pages, type Section } from "./pages";
export default async function Gate({
  parentId,
  section,
  id,
}: {
  parentId?: string;
  section: Section;
  id?: string;
}) {
  const me = await dashboard(section, id);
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
  const initial = me;
  return (
    <Portal
      parentId={parentId}
      key={section + id + me.uid}
      initial={initial}
      section={section}
      id={id}
    />
  );
}
