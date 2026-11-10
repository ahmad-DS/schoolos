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
