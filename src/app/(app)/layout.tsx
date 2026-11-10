import { Suspense } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";

/**
 * Authenticated area. The shell reads the session, so it streams in behind
 * Suspense while the skeleton prerenders (ADR-0009).
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
