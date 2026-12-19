import "server-only";

import { forbidden, redirect } from "next/navigation";

import type { Role } from "@/lib/rbac/roles";
import { NO_SCHOOL_LOGIN } from "@/lib/routes";
import { createServerSupabase } from "@/lib/supabase/server";

import { getSession, type Session } from "./session";
import { SupabaseAuthProvider } from "./supabase-provider";

/**
 * Session or redirect to /login. Someone signed in without an active school
 * gets a reason: proxy.ts would send a plain /login back here, in a loop.
 */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (session) return session;
  const user = await new SupabaseAuthProvider(await createServerSupabase()).getVerifiedUser();
  redirect(user ? NO_SCHOOL_LOGIN : "/login");
}

/**
 * Guard for pages, layouts and server actions.
 * - No session → redirect to /login
 * - Effective role not in `roles` → 403 (app/forbidden.tsx)
 * With no roles given, any signed-in member passes.
 */
export async function requireRole(...roles: readonly Role[]): Promise<Session> {
  const session = await requireSession();
  if (roles.length > 0 && !roles.includes(session.role)) forbidden();
  return session;
}
