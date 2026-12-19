"use server";

import { z } from "zod";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";

export const markAllRead = createAction({
  label: "mark notifications as read",
  roles: [],
  schema: z.object({}),
  handler: async (_input, { supabase, session }) => {
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("school_id", session.schoolId)
      .eq("user_id", session.user.id)
      .is("read_at", null);
    if (error) return fail(dbErrorMessage(error, "mark notifications as read"));
    return ok(null);
  },
});
