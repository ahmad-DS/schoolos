"use server";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";
import { logActivity } from "@/lib/activity/log-activity";
import { rolesFor } from "@/lib/rbac/permissions";

import { parentMessageSchema, replySchema, sendMessageSchema } from "./schemas";

/** Staff message to parents. The database checks who the caller may address. */
export const sendMessage = createAction({
  label: "send the message",
  roles: rolesFor("communication:send"),
  schema: sendMessageSchema,
  handler: async ({ to, subject, body }, { supabase, session }) => {
    const [audience, target] = to.split(":") as [string, string | undefined];
    const { data, error } = await supabase.rpc("send_message", { p_audience: audience, p_target: target ?? null!, p_subject: subject, p_body: body });
    if (error) return fail(error.code === "P0002" ? "No parents are linked to those students." : dbErrorMessage(error, "send the message"));
    await logActivity(supabase, session, { action: "message.sent", metadata: { audience, recipients: data } });
    return ok({ recipients: data });
  },
});

export const replyToMessage = createAction({
  label: "send the reply",
  roles: rolesFor("communication:send"),
  schema: replySchema,
  handler: async ({ messageId, body }, { supabase, session }) => {
    const { error } = await supabase.rpc("reply_to_message", { p_message: messageId, p_body: body });
    if (error) return fail(dbErrorMessage(error, "send the reply"));
    await logActivity(supabase, session, { action: "message.replied", entityType: "message", entityId: messageId });
    return ok(null);
  },
});

export const sendParentMessage = createAction({
  label: "send your message",
  roles: ["parent"],
  schema: parentMessageSchema,
  handler: async ({ studentId, body }, { supabase, session }) => {
    const { data, error } = await supabase.rpc("send_parent_message", { p_student: studentId, p_body: body });
    if (error) return fail(dbErrorMessage(error, "send your message"));
    await logActivity(supabase, session, { action: "message.sent", entityType: "message", entityId: data });
    return ok(null);
  },
});
