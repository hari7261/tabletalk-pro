import { PageLoader } from "@/components/ui/PageLoader";

export default function AdminLoading() {
  return <PageLoader title="Loading Restaurant Admin…" subtitle="Fetching orders, tables, and payments" />;
}
