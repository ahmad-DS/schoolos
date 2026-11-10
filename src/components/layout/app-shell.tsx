import type { ReactNode } from "react";

import { requireSession } from "@/lib/auth";

import { BottomNav } from "./bottom-nav";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";

/**
 * Authenticated shell. Reads the session, so it must render inside <Suspense>
 * (see (app)/layout.tsx and ADR-0009).
 */
export async function AppShell({ children }: { children: ReactNode }) {
  const session = await requireSession();
  return (
    <div className="flex min-h-dvh bg-muted/30">
      <Sidebar role={session.role} schoolName={session.school.name} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar session={session} />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-24 md:px-6 md:pb-10">
          {children}
        </main>
      </div>
      <BottomNav role={session.role} />
    </div>
  );
}
