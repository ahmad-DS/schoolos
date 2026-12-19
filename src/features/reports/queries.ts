import "server-only";

import { z } from "zod";

import type { Session } from "@/lib/auth";
import { addDays, todayInTimeZone } from "@/lib/domain/dates";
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
