import { UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PagePagination } from "@/components/ui/page-pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { getSectionsToday } from "@/features/dashboard/queries";
import { listStaff, PAGE_SIZE } from "@/features/school/queries";
import { requireRole } from "@/lib/auth";
import { sectionLabel } from "@/lib/domain/sections";
import { rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage(props: PageProps<"/staff">) {
  const session = await requireRole(...rolesFor("staff:view"));
  const sp = await props.searchParams;
  const id = z.uuid().safeParse(sp.id).data;
  const page = id ? 1 : Math.max(1, Math.floor(Number(sp.page)) || 1);
  const [{ staff, total }, sections] = await Promise.all([listStaff(session, page, id), getSectionsToday(session)]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Staff"
        description={id ? "Search result." : `${total} teachers and office staff.`}
        actions={id ? <Button asChild variant="outline"><Link href="/staff">Show all staff</Link></Button> : null}
      />
      {staff.length === 0 ? (
        <EmptyState icon={UserRound} title={id ? "Staff member not found" : "No staff yet"} description={id ? "They may have been removed from the school." : "Teachers and office staff appear here."} />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {staff.map((s) => {
            const classes = sections.filter((x) => x.class_teacher_id === s.id).map((x) => sectionLabel(x.class_name, x.grade_level, x.section_name));
            return (
              <li key={s.id} className="flex gap-3 px-4 py-3">
                <UserAvatar name={s.full_name} />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{s.full_name}</span>
                    {s.status !== "active" ? <StatusBadge tone="neutral">{s.status.replace("_", " ")}</StatusBadge> : null}
                    {classes.length ? <StatusBadge tone="accent">Class teacher {classes.join(", ")}</StatusBadge> : null}
                  </div>
                  <p className="text-muted-foreground">
                    {[s.designation ?? (s.staff_type === "teaching" ? "Teacher" : "Staff"), s.employee_code].join(" · ")}
                  </p>
                  <p className="break-all text-muted-foreground">{[s.phone, s.email].filter(Boolean).join(" · ")}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {total > PAGE_SIZE ? <PagePagination page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/staff?page=${p}`} /> : null}
    </div>
  );
}
