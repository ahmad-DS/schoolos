import "server-only";

import { z } from "zod";

import type { Session } from "@/lib/auth";
import { addDays, todayInTimeZone } from "@/lib/domain/dates";
import { sectionLabel } from "@/lib/domain/sections";
import { createServerSupabase } from "@/lib/supabase/server";

const PAGE = 1000;

/** The requested range, falling back to the last 30 days for anything invalid. */
export function reportRange(session: Session, from: unknown, to: unknown) {
  const today = todayInTimeZone(session.school.timezone);
  const date = (v: unknown, fallback: string) => (z.iso.date().safeParse(v).success ? (v as string) : fallback);
  const end = date(to, today);
  const start = date(from, addDays(end, -29));
  return start <= end ? { from: start, to: end } : { from: end, to: start };
}

export async function getAttendanceReport(from: string, to: string) {
  const supabase = await createServerSupabase();
  const fetchPage = (offset: number) =>
    supabase.rpc("attendance_report", { p_from: from, p_to: to }).order("student_id").order("section_id").range(offset, offset + PAGE - 1);
  const rows: NonNullable<Awaited<ReturnType<typeof fetchPage>>["data"]> = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await fetchPage(offset);
    if (error) throw new Error(`Couldn't load the attendance report: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

/** Every section with its label, oldest years included: a report can cover past years. */
export async function listReportSections(session: Session): Promise<{ id: string; label: string }[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("sections")
    .select("id, name, classes!inner(name, grade_level, display_order, academic_sessions!inner(name, starts_on, is_current))")
    .eq("school_id", session.schoolId);
  if (error) throw new Error(`Couldn't load sections: ${error.message}`);
  return data
    .sort(
      (a, b) =>
        b.classes.academic_sessions.starts_on.localeCompare(a.classes.academic_sessions.starts_on) ||
        a.classes.display_order - b.classes.display_order ||
        a.name.localeCompare(b.name),
    )
    .map((s) => {
      const year = s.classes.academic_sessions;
      const label = sectionLabel(s.classes.name, s.classes.grade_level, s.name);
      return { id: s.id, label: year.is_current ? label : `${label} (${year.name})` };
    });
}

export async function getStudentExport(session: Session) {
  const supabase = await createServerSupabase();
  const today = todayInTimeZone(session.school.timezone);
  const fetchPage = (offset: number) =>
    supabase.rpc("student_directory", { p_today: today }).order("id").range(offset, offset + PAGE - 1);
  const rows: NonNullable<Awaited<ReturnType<typeof fetchPage>>["data"]> = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await fetchPage(offset);
    if (error) throw new Error(`Couldn't export students: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}
