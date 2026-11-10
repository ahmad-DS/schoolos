import { Skeleton } from "@/components/ui/skeleton";

import { Brand } from "./brand";

/** Static fallback while the session-dependent shell streams in. */
export function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh bg-muted/30" aria-busy="true" aria-label="Loading">
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar md:flex">
        <div className="flex h-14 items-center border-b px-4">
          <Brand />
        </div>
        <div className="space-y-2 p-3">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-7 w-full" />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center gap-3 border-b bg-background px-4 md:px-6">
          <Skeleton className="h-9 w-full max-w-md" />
          <Skeleton className="ml-auto size-8 rounded-full" />
        </div>
        <div className="mx-auto w-full max-w-7xl px-4 pt-6 md:px-6">
          <PageSkeleton />
        </div>
      </div>
    </div>
  );
}

/** Content-area skeleton used by route loading.tsx files. */
export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-72" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
