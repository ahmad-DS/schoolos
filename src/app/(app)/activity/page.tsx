import { Activity } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { PagePagination } from "@/components/ui/page-pagination";
import { listActivity, PAGE_SIZE } from "@/features/school/queries";
import { requireRole } from "@/lib/auth";
import { rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Activity log" };

/** "attendance.submitted" → "Attendance submitted" */
const describe = (action: string) => {
  const text = action.replace(/^auth\./, "").replace(/[._]/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export default async function ActivityPage(props: PageProps<"/activity">) {
  const session = await requireRole(...rolesFor("activity:view"));
  const sp = await props.searchParams;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const { entries, total } = await listActivity(session, page);
  const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: session.school.timezone });

  return (
    <div className="space-y-4">
      <PageHeader title="Activity log" description="Who changed what, and when." />
      {!entries.length ? (
        <EmptyState icon={Activity} title="Nothing to show" description="Changes made in the school appear here." />
      ) : (
        <>
          <ul className="divide-y rounded-lg border bg-card">
            {entries.map((a) => (
              <li key={a.id} className="flex flex-col gap-0.5 px-4 py-2.5 text-sm sm:flex-row sm:justify-between sm:gap-3">
                <span>
                  <span className="font-medium">{a.users?.full_name || "Someone"}</span> · {describe(a.action)}
                </span>
                <span className="text-muted-foreground">{when.format(new Date(a.created_at))}</span>
              </li>
            ))}
          </ul>
          <PagePagination page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/activity?page=${p}`} />
        </>
      )}
    </div>
  );
}
