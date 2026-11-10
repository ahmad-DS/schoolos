import Link from "next/link";

import type { Session } from "@/lib/auth";
import { homeFor } from "@/lib/rbac/permissions";

import { BrandMark } from "./brand";
import { GlobalSearch } from "./global-search";
import { UserMenu } from "./user-menu";

export function TopBar({ session }: { session: Session }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-6">
      <Link href={homeFor(session.role)} className="shrink-0 md:hidden" aria-label="SchoolOS home">
        <BrandMark />
      </Link>
      <div className="min-w-0 flex-1">
        <GlobalSearch />
      </div>
      <UserMenu name={session.user.fullName} email={session.user.email} role={session.role} />
    </header>
  );
}
