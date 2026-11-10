import Link from "next/link";

import { cn } from "@/lib/utils";

export const PROFILE_TABS = [
  { key: "overview", label: "Overview" },
  { key: "personal", label: "Personal details" },
  { key: "parents", label: "Parent / Guardian" },
  { key: "attendance", label: "Attendance" },
  { key: "communication", label: "Communication" },
  { key: "documents", label: "Documents" },
  { key: "activity", label: "Activity" },
] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number]["key"];

/** Link-based tabs: the active tab lives in the URL (?tab=), so it is shareable. */
export function ProfileTabs({ studentId, active, showActivity }: { studentId: string; active: ProfileTab; showActivity: boolean }) {
  const tabs = PROFILE_TABS.filter((t) => t.key !== "activity" || showActivity);
  return (
    <nav aria-label="Student profile sections" className="-mx-4 overflow-x-auto border-b px-4 md:mx-0 md:px-0">
      <ul className="flex min-w-max gap-1">
        {tabs.map((t) => (
          <li key={t.key}>
            <Link
              href={t.key === "overview" ? `/students/${studentId}` : `/students/${studentId}?tab=${t.key}`}
              scroll={false}
              aria-current={active === t.key ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex h-10 items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors",
                active === t.key ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
