import type { Metadata } from "next";

import { RoutePlaceholder } from "@/components/layout/route-placeholder";

export const metadata: Metadata = { title: "Communication" };

export default function Page() {
  return <RoutePlaceholder navKey="communication" />;
}
