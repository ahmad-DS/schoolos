import "server-only";

import type { Session } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export async function listNotifications(session: Session) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, body, link, read_at, created_at")
    .eq("school_id", session.schoolId)
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`Couldn't load notifications: ${error.message}`);
  return data;
}
