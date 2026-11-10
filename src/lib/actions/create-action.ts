import "server-only";

import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";

import { requireRole, type Session } from "@/lib/auth";
import type { Role } from "@/lib/rbac/roles";
import { createServerSupabase, type ServerSupabase } from "@/lib/supabase/server";

import type { ActionResult } from "./result";

type Ctx<TSession> = { session: TSession; supabase: ServerSupabase };

/**
 * The only way to define a mutating server action (ADR-0006):
 * authorise → validate → run → typed result. Navigation errors
 * (redirect, forbidden) propagate. Unexpected errors become a generic message.
 */
export function createAction<S extends z.ZodType, T>(config: {
  /** What the action does, for error messages: "update the student". */
  label: string;
  /** Roles allowed to call the action. Empty array = any signed-in member. */
  roles: readonly Role[];
  schema: S;
  handler: (input: z.infer<S>, ctx: Ctx<Session>) => Promise<ActionResult<T>>;
}) {
  return wrap(
    config.label,
    config.schema,
    async () => ({ session: await requireRole(...config.roles), supabase: await createServerSupabase() }),
    config.handler,
  );
}

/** For the few unauthenticated actions (login). Still validated and error-safe. */
export function createPublicAction<S extends z.ZodType, T>(config: {
  label: string;
  schema: S;
  handler: (input: z.infer<S>, ctx: Ctx<null>) => Promise<ActionResult<T>>;
}) {
  return wrap(
    config.label,
    config.schema,
    async () => ({ session: null, supabase: await createServerSupabase() }),
    config.handler,
  );
}

function wrap<S extends z.ZodType, T, C>(
  label: string,
  schema: S,
  authorize: () => Promise<C>,
  run: (input: z.infer<S>, ctx: C) => Promise<ActionResult<T>>,
) {
  return async (raw: z.input<S>): Promise<ActionResult<T>> => {
    try {
      // Authorise before validating, so unauthorised callers learn nothing.
      const ctx = await authorize();
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        const fieldErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = issue.path.join(".") || "_form";
          fieldErrors[key] ??= issue.message;
        }
        const first = Object.values(fieldErrors)[0];
        return { ok: false, error: first ? `Couldn't ${label}: ${first}` : `Couldn't ${label}.`, fieldErrors };
      }
      return await run(parsed.data, ctx);
    } catch (error) {
      unstable_rethrow(error);
      console.error(`[action] ${label}: unexpected error`, error);
      const detail = error instanceof Error && error.message ? ` (${error.message.slice(0, 120)})` : "";
      return { ok: false, error: `Couldn't ${label} because of an unexpected server error${detail}. Please try again.` };
    }
  };
}
