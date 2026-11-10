import "server-only";

import { forbidden, redirect } from "next/navigation";

import type { Role } from "@/lib/rbac/roles";

import { getSession, type Session } from "./session";

/** Session or redirect to /login. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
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
