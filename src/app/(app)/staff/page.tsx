import type { Metadata } from "next";

import { RoutePlaceholder } from "@/components/layout/route-placeholder";

export const metadata: Metadata = { title: "Staff" };

export default function Page() {
  return <RoutePlaceholder navKey="staff" />;
}
