import { ChevronLeft, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { RegisterForm } from "@/features/attendance/components/register-form";
import { getRegister } from "@/features/attendance/queries";
import { getSection } from "@/features/classes/queries";
import { selectClass } from "@/features/students/components/student-filters";
import { requireRole } from "@/lib/auth";
import { formatLongDate, todayInTimeZone } from "@/lib/domain/dates";
import { canEditRegister, earliestEditableDate } from "@/lib/domain/register";
import { sectionLabel } from "@/lib/domain/sections";
import { can, rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Mark attendance" };

export default async function RegisterPage(props: PageProps<"/attendance/[sectionId]">) {
  const session = await requireRole(...rolesFor("attendance:mark"));
  const { sectionId } = await props.params;
  const sp = await props.searchParams;
  const { section } = await getSection(session, sectionId);
  const today = todayInTimeZone(session.school.timezone);
  // Only admins can pick another day, and only within the editable window.
  const canPickDate = can(session.role, "classes:manage");
  const requested = typeof sp.date === "string" ? sp.date : today;
  const date = canPickDate && z.iso.date().safeParse(requested).success && requested >= earliestEditableDate(today) && requested <= today ? requested : today;
  const register = await getRegister(session, sectionId, date);
  const label = sectionLabel(section.class_name, section.grade_level, section.section_name);

  return (
    <div className="space-y-4">
      <Link href="/attendance" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> Attendance
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{label} attendance</h1>
          <p className="mt-1 text-sm text-muted-foreground">{formatLongDate(date)}</p>
          <StatusBadge tone={register.submitted ? "success" : "warning"} className="mt-2">
            {register.submitted ? "Submitted" : "Not submitted"}
          </StatusBadge>
        </div>
        {canPickDate ? (
          <form className="flex gap-2">
            <label className="sr-only" htmlFor="register-date">Date</label>
            <input key={date} id="register-date" type="date" name="date" defaultValue={date} min={earliestEditableDate(today)} max={today} className={selectClass} />
            <Button type="submit" variant="outline" size="lg">Go</Button>
          </form>
        ) : null}
      </div>

      {register.students.length === 0 ? (
        <EmptyState icon={UsersRound} title="No students in this section" description="Students appear here once they are added or imported." />
      ) : canEditRegister(session.role, date, today) ? (
        <RegisterForm key={`${sectionId}-${date}`} sectionId={sectionId} date={date} isToday={date === today} register={register} />
      ) : (
        <EmptyState icon={UsersRound} title="This register is closed" description="Ask your school admin to make a correction." />
      )}
    </div>
  );
}
