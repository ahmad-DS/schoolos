import type { Metadata } from "next";

import { RoutePlaceholder } from "@/components/layout/route-placeholder";

export const metadata: Metadata = { title: "Attendance" };

export default function Page() {
  return <RoutePlaceholder navKey="attendance" />;
}
