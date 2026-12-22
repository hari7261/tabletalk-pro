"use client";

import { useParams } from "next/navigation";
import { TablePortal } from "@/components/food/TablePortal";

export default function RestaurantShortRoutePage() {
  const params = useParams();
  const restaurantSlug = String(params.restaurantSlug || "");
  return <TablePortal slug={restaurantSlug} />;
}
