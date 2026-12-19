import "server-only";

import type { Session } from "@/lib/auth";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

/** Audit actions, named `entity.verb`. Extend as features land. */
export type ActivityAction =
  | "auth.login"
  | "auth.logout"
  | "student.updated"
  | "student.photo_updated"
  | "student.photo_removed"
  | "student.document_uploaded"
  | "student.document_removed"
  | "student.imported"
  | "attendance.submitted"
  | "attendance.updated"
  | "message.sent"
  | "message.replied"
  | "task.created"
  | "task.updated"
  | "school.updated"
  | "section.class_teacher_changed";

export type ActivityInput = {
  action: ActivityAction;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, Json>;
};

/**
 * Append to activity_logs as the signed-in user (RLS: actor_id = auth.uid()).
 * Audit failures are logged but never break the user's action.
 */
export async function logActivity(
  supabase: ServerSupabase,
  session: Pick<Session, "schoolId" | "user">,
  input: ActivityInput,
): Promise<void> {
  const { error } = await supabase.from("activity_logs").insert({
    school_id: session.schoolId,
    actor_id: session.user.id,
    action: input.action,
    entity_type: input.entityType ?? null,
    entity_id: input.entityId ?? null,
    metadata: input.metadata ?? {},
  });
  if (error) console.error("[activity] failed to log", input.action, error.message);
}
