import "server-only";

import type { Session } from "@/lib/auth";
import { ATTENDANCE_RULES } from "@/lib/domain/attendance";
import { todayInTimeZone } from "@/lib/domain/dates";
import type { DashboardSummary } from "@/lib/domain/pulse";
import { compareSections } from "@/lib/domain/sections";
import { createServerSupabase } from "@/lib/supabase/server";

export type SectionToday = {
  section_id: string;
  class_name: string;
  grade_level: number;
  class_order: number;
  section_name: string;
  room: string | null;
  class_teacher_id: string | null;
  class_teacher_name: string | null;
  student_count: number;
  submitted: boolean;
  present: number;
  absent: number;
  late: number;
  on_leave: number;
  marked: number;
  attendance_rate: number | null;
};

/**
 * Today's per-section attendance. Runs as the user (RLS applies). Not cached:
 * tenant data (docs/guidelines/caching.md).
 */
export async function getSectionsToday(session: Session, date?: string): Promise<SectionToday[]> {
  const supabase = await createServerSupabase();
  const day = date ?? todayInTimeZone(session.school.timezone);
  const { data, error } = await supabase.rpc("section_overview", { p_date: day });
  if (error) throw new Error(`Couldn't load today's attendance by section: ${error.message}`);
  return (data ?? [])
    .map((r) => ({ ...r, attendance_rate: r.attendance_rate === null ? null : Number(r.attendance_rate) }))
    .sort(compareSections);
}

export async function getDashboard(session: Session) {
  const supabase = await createServerSupabase();
  const today = todayInTimeZone(session.school.timezone);
  const [summary, sections] = await Promise.all([
    supabase.rpc("dashboard_summary", {
      p_date: today,
      p_streak_threshold: ATTENDANCE_RULES.consecutiveAbsenceDays,
      p_low_rate: ATTENDANCE_RULES.lowRate,
    }),
    getSectionsToday(session, today),
  ]);
  if (summary.error) throw new Error(`Couldn't load the dashboard summary: ${summary.error.message}`);
  return { today, summary: summary.data as unknown as DashboardSummary, sections };
}
