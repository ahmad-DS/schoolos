import "server-only";

import type { Session } from "@/lib/auth";
import { todayInTimeZone } from "@/lib/domain/dates";
import { createServerSupabase } from "@/lib/supabase/server";

export type TaskFilter = "open" | "overdue" | "done";

/** Read-only task list (Phase 2). RLS: admins see all, others their own. */
export async function listTasks(session: Session, filter: TaskFilter) {
  const supabase = await createServerSupabase();
  const today = todayInTimeZone(session.school.timezone);
  let q = supabase
    .from("tasks")
    .select("id, title, status, priority, due_on, completed_at, related_entity_type, related_entity_id, users:assignee_id(full_name)")
    .eq("school_id", session.schoolId)
    .order("due_on", { ascending: true, nullsFirst: false })
    .limit(200);
  if (filter === "open") q = q.in("status", ["todo", "in_progress"]);
  if (filter === "overdue") q = q.in("status", ["todo", "in_progress"]).lt("due_on", today);
  if (filter === "done") q = q.eq("status", "done");
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load tasks: ${error.message}`);
  return { today, tasks: data ?? [] };
}

/** Staff with an app account, for assigning tasks (the office only; RLS hides memberships from others). */
export async function listAssignees(session: Session) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("school_memberships")
    .select("user_id, users!school_memberships_user_id_fkey(full_name)")
    .eq("school_id", session.schoolId)
    .eq("status", "active")
    .neq("role", "parent");
  if (error) throw new Error(`Couldn't load staff: ${error.message}`);
  const byId = new Map((data ?? []).map((m) => [m.user_id, m.users?.full_name ?? "Staff member"]));
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}
