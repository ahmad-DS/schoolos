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
