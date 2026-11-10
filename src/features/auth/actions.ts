"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { createAction, createPublicAction } from "@/lib/actions/create-action";
import { fail } from "@/lib/actions/result";
import { logActivity } from "@/lib/activity/log-activity";
import { track } from "@/lib/analytics/track";
import { loadSession } from "@/lib/auth";
import { SupabaseAuthProvider } from "@/lib/auth/supabase-provider";
import { demoConfig } from "@/lib/env";
import type { ServerSupabase } from "@/lib/supabase/server";

import { demoEmailFor } from "./demo-accounts";
import { demoLoginSchema, loginSchema, safeNextPath } from "./schemas";

async function signInAndRecord(
  supabase: ServerSupabase,
  email: string,
  password: string,
  method: "password" | "demo",
) {
  const auth = new SupabaseAuthProvider(supabase);
  const result = await auth.signInWithPassword(email, password);
  if (!result.ok) return fail(result.error);

  // Same client that just signed in, so RLS sees the new user.
  const session = await loadSession(supabase);
  if (!session) {
    await auth.signOut();
    return fail("Your account is not linked to a school yet. Please contact your school office.");
  }

  await Promise.all([
    logActivity(supabase, session, { action: "auth.login", metadata: { method } }),
    track(supabase, session, "login_succeeded", { role: session.role, method }, "/login"),
  ]);
  return null;
}

export const signIn = createPublicAction({
  schema: loginSchema,
  handler: async ({ email, password, next }, { supabase }) => {
    const failure = await signInAndRecord(supabase, email, password, "password");
    if (failure) return failure;
    redirect(safeNextPath(next));
  },
});

export const demoSignIn = createPublicAction({
  schema: demoLoginSchema,
  handler: async ({ role }, { supabase }) => {
    const demo = demoConfig();
    if (!demo.enabled) return fail("Demo login is disabled in this environment.");
    const failure = await signInAndRecord(supabase, demoEmailFor(role), demo.password, "demo");
    if (failure) return failure;
    redirect("/dashboard");
  },
});

export const signOut = createAction({
  roles: [],
  schema: z.object({}),
  handler: async (_input, { supabase, session }) => {
    await Promise.all([
      logActivity(supabase, session, { action: "auth.logout" }),
      track(supabase, session, "logout", { role: session.role }),
    ]);
    await new SupabaseAuthProvider(supabase).signOut();
    redirect("/login");
  },
});
