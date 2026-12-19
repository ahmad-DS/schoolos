"use server";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";
import { logActivity } from "@/lib/activity/log-activity";
import { rolesFor } from "@/lib/rbac/permissions";

import { schoolSchema } from "./schemas";

export const updateSchool = createAction({
  label: "update the school details",
  roles: rolesFor("settings:view"),
  schema: schoolSchema,
  handler: async (input, { supabase, session }) => {
    const values = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v || null]));
    const { error } = await supabase.from("schools").update({ ...values, name: input.name }).eq("id", session.schoolId);
    if (error) return fail(dbErrorMessage(error, "update the school details"));
    await logActivity(supabase, session, { action: "school.updated", entityType: "school", entityId: session.schoolId });
    return ok(null);
  },
});
