import { ChevronLeft, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { rateTone } from "@/features/dashboard/components/attendance-by-class";
import { ClassTeacherPicker } from "@/features/classes/components/class-teacher-picker";
import { getSection, listTeachers } from "@/features/classes/queries";
import { StudentTable } from "@/features/students/components/student-table";
import { listStudents } from "@/features/students/queries";
import { requireRole } from "@/lib/auth";
import { sectionLabel } from "@/lib/domain/sections";
import { can, rolesFor } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Section" };

export default async function SectionPage(props: PageProps<"/classes/[sectionId]">) {
  const session = await requireRole(...rolesFor("classes:view"));
  const { sectionId } = await props.params;
  const { section, teacher, subjects } = await getSection(session, sectionId);
  const canManage = can(session.role, "classes:manage");
  const [students, teachers] = await Promise.all([
    listStudents(session, { section: sectionId, sort: "name" }),
    canManage ? listTeachers(session) : Promise.resolve([]),
  ]);
  const label = sectionLabel(section.class_name, section.grade_level, section.section_name);

  return (
    <div className="space-y-4">
      <Link href="/classes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> {session.role === "teacher" ? "My sections" : "Classes"}
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{label}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {section.student_count} students{section.room ? ` · Room ${section.room}` : ""}
          </p>
        </div>
        {can(session.role, "attendance:mark") ? (
          <Button asChild size="lg">
            <Link href={`/attendance/${section.section_id}`}>{section.submitted ? "Edit attendance" : "Take attendance"}</Link>
          </Button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Students" value={section.student_count} />
        <StatCard
          label="Attendance today"
          value={section.submitted ? <span className={cn(rateTone(section.attendance_rate))}>{section.attendance_rate === null ? "—" : `${section.attendance_rate}%`}</span> : "—"}
          hint={section.submitted ? `${section.present + section.late} present · ${section.absent} absent` : "Not submitted yet"}
        />
        <StatCard label="Late today" value={section.submitted ? section.late : "—"} />
        <StatCard label="On leave today" value={section.submitted ? section.on_leave : "—"} />
      </div>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="text-sm font-semibold">Class teacher</h2>
        <p className="mt-1 text-sm">
          {teacher ? (
            <>
              {teacher.full_name}
              {teacher.phone ? <span className="text-muted-foreground"> · {teacher.phone}</span> : null}
            </>
          ) : (
            <span className="text-warning">No class teacher assigned</span>
          )}
        </p>
        {canManage ? (
          <div className="mt-3">
            <ClassTeacherPicker sectionId={section.section_id} current={section.class_teacher_id} teachers={teachers} />
          </div>
        ) : null}
        {subjects.length ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {subjects.map((s) => (
              <StatusBadge key={`${s.subject}-${s.staff!.id}`} tone="neutral">
                {s.subject}: {s.staff!.full_name}
              </StatusBadge>
            ))}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="students-heading" className="space-y-2">
        <h2 id="students-heading" className="text-sm font-semibold">Students</h2>
        {students.rows.length === 0 ? (
          <EmptyState icon={UsersRound} title="No students in this section" description="Students appear here once they are added or imported." />
        ) : (
          <StudentTable rows={students.rows} filters={{ section: sectionId }} sort="name" />
        )}
        {students.total > students.rows.length ? (
          <Link href={`/students?section=${sectionId}`} className="text-sm text-primary hover:underline">
            View all {students.total} students
          </Link>
        ) : null}
      </section>
    </div>
  );
}
