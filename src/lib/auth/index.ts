import "server-only";

import { createServerSupabase } from "@/lib/supabase/server";

import type { AuthProvider } from "./provider";
import { SupabaseAuthProvider } from "./supabase-provider";

export type { AuthProvider, SignInResult, VerifiedUser } from "./provider";
export { getSession, loadSession, type Session } from "./session";
export { requireRole, requireSession } from "./require-role";

/** The configured auth provider for this request. */
export async function getAuthProvider(): Promise<AuthProvider> {
  return new SupabaseAuthProvider(await createServerSupabase());
}
