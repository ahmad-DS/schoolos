import { BookOpen, CalendarCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { listClassGroups } from "@/features/classes/queries";
import { requireRole } from "@/lib/auth";
import { formatLongDate, todayInTimeZone } from "@/lib/domain/dates";
import { sectionLabel } from "@/lib/domain/sections";
import { rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Attendance" };

export default async function AttendancePage() {
  const session = await requireRole(...rolesFor("attendance:view"));

  if (session.role === "parent") {
    return (
      <>
        <PageHeader title="Attendance" description="Your children's attendance." />
        <EmptyState
          icon={CalendarCheck}
          title="Open a child's profile"
          description="Each profile has an Attendance tab with the daily history."
          action={
            <Button asChild>
              <Link href="/portal">View my children</Link>
            </Button>
          }
        />
      </>
    );
  }

  const today = todayInTimeZone(session.school.timezone);
  const sections = (await listClassGroups(session)).flatMap((g) => g.sections);
  // Pending registers first: they are the job to do.
  sections.sort((a, b) => Number(a.submitted) - Number(b.submitted));
  const pending = sections.filter((s) => !s.submitted).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Attendance"
        description={`${formatLongDate(today)} · ${pending === 0 ? "all registers submitted" : `${pending} ${pending === 1 ? "register" : "registers"} to submit`}`}
      />
      {sections.length === 0 ? (
        <EmptyState icon={BookOpen} title="No sections to mark" description="Sections you can take attendance for appear here." />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {sections.map((s) => (
            <li key={s.section_id}>
              <Link href={`/attendance/${s.section_id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
                <span className="min-w-0">
                  <span className="block font-medium">{sectionLabel(s.class_name, s.grade_level, s.section_name)}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {s.submitted ? `${s.present + s.late} present · ${s.absent} absent` : `${s.student_count} students`}
                  </span>
                </span>
                <StatusBadge tone={s.submitted ? "success" : "warning"}>{s.submitted ? "Submitted" : "Not submitted"}</StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
