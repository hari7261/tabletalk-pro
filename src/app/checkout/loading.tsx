import { PageLoader } from "@/components/ui/PageLoader";

export default function CheckoutLoading() {
  return <PageLoader title="Preparing UPI Checkout…" subtitle="Verifying your cart & total" />;
}
