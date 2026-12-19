"use server";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";
import { logActivity } from "@/lib/activity/log-activity";
import { can, rolesFor } from "@/lib/rbac/permissions";

import { createTaskSchema, taskStatusSchema } from "./schemas";

export const createTask = createAction({
  label: "create the task",
  roles: rolesFor("tasks:view"),
  schema: createTaskSchema,
  handler: async (input, { supabase, session }) => {
    // Teachers make their own to-dos; the office can assign to any staff member.
    const assignee = can(session.role, "classes:manage") && input.assigneeId ? input.assigneeId : session.user.id;
    if (assignee !== session.user.id) {
      const { data } = await supabase
        .from("school_memberships")
        .select("id")
        .eq("school_id", session.schoolId)
        .eq("user_id", assignee)
        .eq("status", "active")
        .neq("role", "parent")
        .limit(1);
      if (!data?.length) return fail("That person isn't on the staff of this school.");
    }
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        school_id: session.schoolId,
        title: input.title,
        description: input.description || null,
        priority: input.priority,
        due_on: input.dueOn || null,
        assignee_id: assignee,
        created_by: session.user.id,
      })
      .select("id")
      .single();
    if (error) return fail(dbErrorMessage(error, "create the task"));
    if (assignee !== session.user.id) {
      const { error: notifyError } = await supabase
        .from("notifications")
        .insert({ school_id: session.schoolId, user_id: assignee, type: "task.assigned", title: "New task for you", body: input.title, link: `/tasks?task=${data.id}` });
      if (notifyError) console.error("[tasks] failed to notify", notifyError.message);
    }
    await logActivity(supabase, session, { action: "task.created", entityType: "task", entityId: data.id });
    return ok({ id: data.id });
  },
});

export const setTaskStatus = createAction({
  label: "update the task",
  roles: rolesFor("tasks:view"),
  schema: taskStatusSchema,
  handler: async ({ id, status }, { supabase, session }) => {
    const { data, error } = await supabase
      .from("tasks")
      .update({ status, completed_at: status === "done" ? new Date().toISOString() : null })
      .eq("school_id", session.schoolId)
      .eq("id", id)
      .select("id");
    if (error) return fail(dbErrorMessage(error, "update the task"));
    if (!data.length) return fail("That task wasn't found, or isn't yours to change.");
    await logActivity(supabase, session, { action: "task.updated", entityType: "task", entityId: id, metadata: { status } });
    return ok(null);
  },
});
