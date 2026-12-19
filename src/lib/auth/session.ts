import "server-only";

import { connection } from "next/server";
import { cache } from "react";

import { resolveActiveSchool } from "@/lib/domain/membership";
import { pickEffectiveRole, type Role } from "@/lib/rbac/roles";
import { createServerSupabase, type ServerSupabase } from "@/lib/supabase/server";

import { SupabaseAuthProvider } from "./supabase-provider";

export type Session = {
  user: { id: string; email: string | null; fullName: string };
  /** Effective role in the active school (highest-privilege role held). */
  role: Role;
  /** All roles held in the active school. */
  roles: Role[];
  schoolId: string;
  school: { id: string; name: string; timezone: string };
};

/**
 * Build the session for a given client. Exposed for the login flow, which
 * must read the session with the same client that just signed in.
 */
export async function loadSession(supabase: ServerSupabase): Promise<Session | null> {
  const verified = await new SupabaseAuthProvider(supabase).getVerifiedUser();
  if (!verified) return null;

  const [{ data: profile }, { data: memberships, error }] = await Promise.all([
    supabase.from("users").select("full_name, email").eq("id", verified.id).maybeSingle(),
    supabase
      .from("school_memberships")
      .select("school_id, role, created_at, schools(id, name, timezone)")
      .eq("user_id", verified.id)
      .eq("status", "active"),
  ]);

  // A failed read is not "no school": throw, so the error page offers a retry.
  if (error) throw new Error(`Couldn't load your school: ${error.message}`);
  if (!memberships.length) return null;

  const claimed = verified.appMetadata.active_school_id;
  const schoolId = resolveActiveSchool(
    memberships.map((m) => ({ schoolId: m.school_id, createdAt: m.created_at })),
    typeof claimed === "string" ? claimed : null,
  );
  const inSchool = memberships.filter((m) => m.school_id === schoolId);
  const roles = inSchool.map((m) => m.role);
  const role = pickEffectiveRole(roles);
  const school = inSchool[0]?.schools;
  if (!schoolId || !role || !school) return null;

  return {
    user: {
      id: verified.id,
      email: profile?.email ?? verified.email,
      fullName: profile?.full_name || verified.email || "User",
    },
    role,
    roles,
    schoolId,
    school: { id: school.id, name: school.name, timezone: school.timezone },
  };
}

/** The current request's session, memoised per request. Null when signed out. */
export const getSession = cache(async (): Promise<Session | null> => {
  // Session reads are always request-time: token expiry checks use the clock,
  // so they must never run during prerender or prefetch (ADR-0009).
  await connection();
  return loadSession(await createServerSupabase());
});
