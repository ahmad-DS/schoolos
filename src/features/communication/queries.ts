import "server-only";

import type { Session } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export type MessageFilter = "all" | "unanswered" | "sent";

/** Read-only message list (Phase 2). RLS limits parents to their own messages. */
export async function listMessages(session: Session, filter: MessageFilter) {
  const supabase = await createServerSupabase();
  let q = supabase
    .from("messages")
    .select(
      "id, direction, channel, subject, body, status, sent_at, replied_at, audience, students!messages_student_fk(id, first_name, last_name), sender:parents!messages_sender_parent_fk(full_name)",
    )
    .eq("school_id", session.schoolId)
    .order("sent_at", { ascending: false, nullsFirst: false })
    .limit(100);
  if (filter === "unanswered") q = q.eq("direction", "inbound").is("replied_at", null);
  if (filter === "sent") q = q.eq("direction", "outbound");
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load messages: ${error.message}`);
  return data ?? [];
}

/** Recent absence alerts and corrections for the signed-in parent (RLS limits them). */
export async function listAbsenceAlerts(session: Session, since: string) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("messages")
    .select("id, subject, body, sent_at")
    .eq("school_id", session.schoolId)
    .not("audience->>alertDate", "is", null)
    .gte("audience->>alertDate", since)
    .order("sent_at", { ascending: false })
    .limit(10);
  if (error) throw new Error(`Couldn't load absence alerts: ${error.message}`);
  return data ?? [];
}

/** The student a new message is about, if the caller may see them (RLS). */
export async function getMessageStudent(session: Session, studentId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(studentId)) return null;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("students").select("id, first_name, last_name").eq("school_id", session.schoolId).eq("id", studentId).maybeSingle();
  return data;
}
