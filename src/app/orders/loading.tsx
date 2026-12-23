import { PageLoader } from "@/components/ui/PageLoader";

export default function OrdersLoading() {
  return <PageLoader title="Loading Orders…" subtitle="Fetching your order history & receipts" />;
}
