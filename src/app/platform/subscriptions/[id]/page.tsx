import Gate from "@/app/platform/gate";
export default function Page({ params }: { params: { id: string } }) {
  return <Gate section="subscriptions" id={params.id} />;
}
