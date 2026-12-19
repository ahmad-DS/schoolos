import "server-only";

import type { Session } from "@/lib/auth";
import type { ServerSupabase } from "@/lib/supabase/server";

/**
 * Product analytics events, named `noun_verb`. Properties must never contain
 * PII (names, emails, phone numbers): use ids and enums.
 */
export type AnalyticsEvents = {
  login_succeeded: { role: string; method: "password" | "demo" };
  logout: { role: string };
  attendance_submitted: { role: string; students: number; absent: number; edit: boolean };
  student_view: { role: string; tab: string };
  student_search: { role: string; source: "global" | "directory"; terms: number; results: number };
  student_import: { stage: "parsed" | "validated" | "imported"; rows: number; ready?: number; errors?: number; file_type: string };
};

export type AnalyticsEvent = keyof AnalyticsEvents;

/** Record an analytics event as the signed-in user. Never throws. */
export async function track<E extends AnalyticsEvent>(
  supabase: ServerSupabase,
  session: Pick<Session, "schoolId" | "user">,
  event: E,
  properties: AnalyticsEvents[E],
  path?: string,
): Promise<void> {
  const { error } = await supabase.from("analytics_events").insert({
    school_id: session.schoolId,
    user_id: session.user.id,
    event,
    properties,
    path: path ?? null,
  });
  if (error) console.error("[analytics] failed to track", event, error.message);
}
