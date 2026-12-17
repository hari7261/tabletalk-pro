import { redirect } from "next/navigation";
import { session } from "./server";
import Portal from "./portal";
import { pages, type Section } from "./pages";
export default async function Gate({
  section,
  id,
}: {
  section: Section;
  id?: string;
}) {
  const me = await session();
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
  return <Portal section={section} id={id} />;
}
