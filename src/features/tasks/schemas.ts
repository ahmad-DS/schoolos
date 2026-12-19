import { z } from "zod";

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Give the task a title.").max(160, "Keep the title under 160 characters."),
  description: z.string().trim().max(1000).default(""),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  dueOn: z.union([z.literal(""), z.iso.date("Invalid due date.")]),
  assigneeId: z.union([z.literal(""), z.uuid("Invalid assignee.")]).default(""),
});
export const taskStatusSchema = z.object({ id: z.uuid("Invalid task."), status: z.enum(["todo", "in_progress", "done", "cancelled"]) });
