import "server-only";

import type { Session } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export const PAGE_SIZE = 25;

export async function listActivity(session: Session, page: number) {
  const supabase = await createServerSupabase();
  const { data, count, error } = await supabase
    .from("activity_logs")
    .select("id, action, created_at, users:actor_id(full_name)", { count: "exact" })
    .eq("school_id", session.schoolId)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  // PGRST103: a page past the end.
  if (error && error.code !== "PGRST103") throw new Error(`Couldn't load the activity log: ${error.message}`);
  return { entries: data ?? [], total: count ?? 0 };
}

/** One page of staff, or just the member with `id` (a search result). */
export async function listStaff(session: Session, page: number, id?: string) {
  const supabase = await createServerSupabase();
  let q = supabase
    .from("staff")
    .select("id, full_name, employee_code, designation, staff_type, status, phone, email", { count: "exact" })
    .eq("school_id", session.schoolId);
  if (id) q = q.eq("id", id);
  const { data, count, error } = await q.order("full_name").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error && error.code !== "PGRST103") throw new Error(`Couldn't load staff: ${error.message}`);
  return { staff: data ?? [], total: count ?? 0 };
}

export async function getSettings(session: Session) {
  const supabase = await createServerSupabase();
  const [school, years, templates] = await Promise.all([
    supabase.from("schools").select("name, board, address, city, state, pincode, phone, email").eq("id", session.schoolId).single(),
    supabase.from("academic_sessions").select("id, name, starts_on, ends_on, is_current").eq("school_id", session.schoolId).order("starts_on", { ascending: false }),
    supabase.from("message_templates").select("id, name, body").eq("school_id", session.schoolId).order("name"),
  ]);
  if (school.error || years.error || templates.error) {
    throw new Error(`Couldn't load settings: ${(school.error ?? years.error ?? templates.error)?.message}`);
  }
  return { school: school.data, years: years.data, templates: templates.data };
}
