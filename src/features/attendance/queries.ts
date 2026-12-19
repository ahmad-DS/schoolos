import "server-only";

import type { Session } from "@/lib/auth";
import type { AttendanceStatus } from "@/lib/domain/attendance";
import { createServerSupabase } from "@/lib/supabase/server";

export type RosterStudent = { id: string; name: string; roll_no: number | null; status: AttendanceStatus | null };
export type Register = { version: string | null; submitted: boolean; students: RosterStudent[] };

/**
 * Active students of a section with their marks on `date`. The caller must
 * already have checked the section is in the user's scope (getSection).
 */
export async function getRegister(session: Session, sectionId: string, date: string): Promise<Register> {
  const supabase = await createServerSupabase();
  const [roster, register] = await Promise.all([
    supabase
      .from("students")
      .select("id, first_name, last_name, roll_no")
      .eq("school_id", session.schoolId)
      .eq("section_id", sectionId)
      .eq("status", "active")
      .order("roll_no")
      .order("first_name"),
    supabase
      .from("attendance")
      .select("status, updated_at, attendance_records(student_id, status)")
      .eq("school_id", session.schoolId)
      .eq("section_id", sectionId)
      .eq("date", date)
      .maybeSingle(),
  ]);
  if (roster.error) throw new Error(`Couldn't load the students: ${roster.error.message}`);
  if (register.error) throw new Error(`Couldn't load the register: ${register.error.message}`);

  const marks = new Map((register.data?.attendance_records ?? []).map((r) => [r.student_id, r.status]));
  return {
    version: register.data?.updated_at ?? null,
    submitted: register.data?.status === "submitted",
    students: (roster.data ?? []).map((s) => ({
      id: s.id,
      name: `${s.first_name} ${s.last_name ?? ""}`.trim(),
      roll_no: s.roll_no,
      status: marks.get(s.id) ?? null,
    })),
  };
}
