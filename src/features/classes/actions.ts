"use server";

import { z } from "zod";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";
import { logActivity } from "@/lib/activity/log-activity";
import { rolesFor } from "@/lib/rbac/permissions";

/** Reassign (or clear) a section's class teacher. Audited. */
export const assignClassTeacher = createAction({
  label: "change the class teacher",
  roles: rolesFor("classes:manage"),
  schema: z.object({ sectionId: z.uuid("Invalid section."), staffId: z.uuid("Choose a teacher.").nullable() }),
  handler: async ({ sectionId, staffId }, { supabase, session }) => {
    const { data: section, error: readError } = await supabase
      .from("sections")
      .select("id, class_teacher_id")
      .eq("school_id", session.schoolId)
      .eq("id", sectionId)
      .maybeSingle();
    if (readError) return fail(dbErrorMessage(readError, "change the class teacher"));
    if (!section) return fail("This section was not found in your school.");
    if (section.class_teacher_id === staffId) return ok({ changed: false });

    if (staffId) {
      // Must be active teaching staff of this school (school_id from the session, never the client).
      const { data: staff } = await supabase
        .from("staff")
        .select("id, staff_type, status")
        .eq("school_id", session.schoolId)
        .eq("id", staffId)
        .maybeSingle();
      if (!staff) return fail("That teacher was not found in your school.");
      if (staff.staff_type !== "teaching" || staff.status !== "active") return fail("Only active teaching staff can be class teachers.");
    }

    const { error } = await supabase.from("sections").update({ class_teacher_id: staffId }).eq("school_id", session.schoolId).eq("id", sectionId);
    if (error) return fail(dbErrorMessage(error, "change the class teacher"));
    await logActivity(supabase, session, {
      action: "section.class_teacher_changed",
      entityType: "section",
      entityId: sectionId,
      metadata: { from: section.class_teacher_id, to: staffId },
    });
    return ok({ changed: true });
  },
});
