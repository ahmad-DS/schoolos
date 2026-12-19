import { z } from "zod";

export const registerSchema = z.object({
  sectionId: z.uuid("Invalid section."),
  date: z.iso.date("Invalid date."),
  /** `updated_at` of the register as loaded; null when none existed. */
  version: z.string().nullable(),
  entries: z
    .array(z.object({ studentId: z.uuid("Invalid student."), status: z.enum(["present", "absent", "late", "leave"]) }))
    .min(1, "There are no students to mark.")
    .max(200, "Too many students for one register."),
});
