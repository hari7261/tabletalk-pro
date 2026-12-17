import Gate from "@/app/platform/gate";
export default function Page({
  searchParams,
}: {
  searchParams: { parent?: string };
}) {
  return <Gate section="new" parentId={searchParams.parent} />;
}
