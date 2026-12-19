import { z } from "zod";

const body = z.string().trim().min(1, "Write a message.").max(2000, "Keep it under 2000 characters.");

export const sendMessageSchema = z.object({
  /** "school", "section:<id>" or "student:<id>". */
  to: z.string().regex(/^(school|(section|student):[0-9a-f-]{36})$/i, "Choose who to send to."),
  subject: z.string().trim().max(120, "Keep the subject under 120 characters."),
  body,
});
export const replySchema = z.object({ messageId: z.uuid("Invalid message."), body });
export const parentMessageSchema = z.object({ studentId: z.uuid("Choose a child."), body });
