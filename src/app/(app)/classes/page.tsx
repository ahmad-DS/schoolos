import { BookOpen, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { rateTone } from "@/features/dashboard/components/attendance-by-class";
import { listClassGroups } from "@/features/classes/queries";
import { requireRole } from "@/lib/auth";
import { classLabel, sectionLabel } from "@/lib/domain/sections";
import { rolesFor } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Classes" };

export default async function ClassesPage(props: PageProps<"/classes">) {
  const session = await requireRole(...rolesFor("classes:view"));
  const sp = await props.searchParams;
  const onlyMissing = sp.attendance === "missing";
  const groups = await listClassGroups(session, { onlyMissing });
  const isTeacher = session.role === "teacher";
  const sectionCount = groups.reduce((n, g) => n + g.sections.length, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title={isTeacher ? "My sections" : "Classes"}
        description={
          onlyMissing
            ? `${sectionCount} ${sectionCount === 1 ? "section has" : "sections have"} not submitted today's attendance`
            : isTeacher
              ? "Sections you teach, with today's attendance."
              : "Sections, class teachers and today's attendance."
        }
      />
      <div className="flex gap-2">
        <Button asChild size="sm" variant={onlyMissing ? "outline" : "secondary"}>
          <Link href="/classes">All sections</Link>
        </Button>
        <Button asChild size="sm" variant={onlyMissing ? "secondary" : "outline"}>
          <Link href="/classes?attendance=missing">Attendance not submitted</Link>
        </Button>
      </div>

      {groups.length === 0 ? (
        onlyMissing ? (
          <EmptyState icon={CircleCheck} title="Every section has submitted attendance" description="Nothing is pending for today." />
        ) : (
          <EmptyState
            icon={BookOpen}
            title={isTeacher ? "You aren't assigned to any sections yet" : "No classes set up yet"}
            description={isTeacher ? "Ask your school admin to assign you as a class or subject teacher." : "Classes and sections appear here once they are created."}
          />
        )
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.class_name} aria-labelledby={`class-${g.class_name}`} className="rounded-lg border bg-card">
              <h2 id={`class-${g.class_name}`} className="border-b px-4 py-2.5 text-sm font-semibold">
                {classLabel(g.class_name, g.grade_level)}
              </h2>
              <ul className="divide-y">
                {g.sections.map((s) => (
                  <li key={s.section_id}>
                    <Link href={`/classes/${s.section_id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted/50 sm:grid-cols-[8rem_1fr_6rem_7rem]">
                      <span className="font-medium">{sectionLabel(g.class_name, g.grade_level, s.section_name)}</span>
                      <span className="order-3 col-span-2 truncate text-sm text-muted-foreground sm:order-none sm:col-span-1">
                        {s.class_teacher_name ?? <span className="text-warning">No class teacher</span>}
                      </span>
                      <span className="order-4 text-sm text-muted-foreground sm:order-none sm:text-right">{s.student_count} students</span>
                      <span className="justify-self-end text-right">
                        {s.submitted ? (
                          <span className={cn("text-sm font-medium tabular-nums", rateTone(s.attendance_rate))}>
                            {s.attendance_rate === null ? "—" : `${s.attendance_rate}%`} today
                          </span>
                        ) : (
                          <StatusBadge tone="warning">Not submitted</StatusBadge>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
