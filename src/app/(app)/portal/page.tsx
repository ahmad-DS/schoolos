import { ChevronRight, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { UserAvatar } from "@/components/ui/user-avatar";
import { RiskBadge } from "@/features/students/components/risk-badge";
import { listStudents } from "@/features/students/queries";
import { requireRole } from "@/lib/auth";
import { formatLongDate, greeting, todayInTimeZone } from "@/lib/domain/dates";
import { completenessFromMissingCount } from "@/lib/domain/profile-completeness";
import { sectionLabel } from "@/lib/domain/sections";
import { rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Home" };

/** Minimal parent portal (Phase 2): the parent's children. The full portal comes later. */
export default async function ParentPortalPage() {
  const session = await requireRole(...rolesFor("portal:view"));
  const { rows } = await listStudents(session, { sort: "name" });
  const today = todayInTimeZone(session.school.timezone);
  return (
    <div className="space-y-4">
      <PageHeader title={`${greeting(session.school.timezone)}, ${session.user.fullName.split(" ")[0]}`} description={`${formatLongDate(today)} · ${session.school.name}`} />
      {rows.length === 0 ? (
        <EmptyState icon={UsersRound} title="No children linked to your account" description="Ask the school office to link your child to your account." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/students/${r.id}`} className="flex items-center gap-3 rounded-lg border bg-card p-4 hover:border-primary/30">
                <UserAvatar name={r.full_name} src={r.photo_url} className="size-12" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{r.full_name}</p>
                  <p className="text-sm text-muted-foreground">{sectionLabel(r.class_name, r.grade_level, r.section_name)}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-medium tabular-nums">{r.attendance_rate === null ? "—" : `${r.attendance_rate}%`} attendance</span>
                    <RiskBadge rate={r.attendance_rate} streak={r.absence_streak} marked={r.marked_days} />
                    <span className="text-muted-foreground">Profile {completenessFromMissingCount(r.profile_missing_count)}%</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
