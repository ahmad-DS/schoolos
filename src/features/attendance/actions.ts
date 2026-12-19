"use server";

import { randomUUID } from "node:crypto";

import { createAction } from "@/lib/actions/create-action";
import { dbErrorMessage } from "@/lib/actions/db-errors";
import { fail, ok } from "@/lib/actions/result";
import { logActivity } from "@/lib/activity/log-activity";
import { track } from "@/lib/analytics/track";
import { getScope } from "@/lib/auth/scope";
import { todayInTimeZone } from "@/lib/domain/dates";
import { canEditRegister, matchesRoster } from "@/lib/domain/register";
import { rolesFor } from "@/lib/rbac/permissions";

import { sendAbsenceAlerts } from "./alerts";
import { registerSchema } from "./schemas";

const LABEL = "save attendance";
const STALE = "Someone else saved this register while you were marking it. Reload the page to see their marks.";

/**
 * Save and submit one section's register. A new register stays a draft until
 * its records are written, so a failed save is never reported as submitted and
 * can simply be retried. Then alerts parents of absent students. Audited.
 */
export const submitRegister = createAction({
  label: LABEL,
  roles: rolesFor("attendance:mark"),
  schema: registerSchema,
  handler: async ({ sectionId, date, version, entries }, { supabase, session }) => {
    const today = todayInTimeZone(session.school.timezone);
    if (!canEditRegister(session.role, date, today)) return fail("Attendance for this date can no longer be changed.");
    const scope = await getScope(session);
    if (scope.sectionIds && !scope.sectionIds.includes(sectionId)) return fail("This section is not assigned to you.");

    const [roster, existing] = await Promise.all([
      supabase.from("students").select("id").eq("school_id", session.schoolId).eq("section_id", sectionId).eq("status", "active"),
      supabase
        .from("attendance")
        .select("id, status, updated_at, attendance_records(id, student_id, status)")
        .eq("school_id", session.schoolId)
        .eq("section_id", sectionId)
        .eq("date", date)
        .maybeSingle(),
    ]);
    const readError = roster.error ?? existing.error;
    if (readError) return fail(dbErrorMessage(readError, LABEL));
    if (!matchesRoster(entries, (roster.data ?? []).map((s) => s.id))) {
      return fail("The student list for this section has changed. Reload the page and mark again.");
    }
    if ((existing.data?.updated_at ?? null) !== version) return fail(STALE);

    // From here the register may already have changed, so the form must pick up the new version to retry.
    const failWrite = (error: { code?: string; message?: string }) => fail(dbErrorMessage(error, LABEL), { _refresh: "1" });
    let registerId = existing.data?.id;
    if (registerId) {
      // Compare-and-swap on updated_at (a trigger bumps it), so of two concurrent saves only one proceeds.
      const claim = await supabase
        .from("attendance")
        .update({ taken_by: session.user.id })
        .eq("school_id", session.schoolId)
        .eq("id", registerId)
        .eq("updated_at", version!)
        .select("id");
      if (claim.error) return fail(dbErrorMessage(claim.error, LABEL));
      if (!claim.data?.length) return fail(STALE);
    } else {
      const created = await supabase
        .from("attendance")
        .insert({ school_id: session.schoolId, section_id: sectionId, date, taken_by: session.user.id, created_by: session.user.id })
        .select("id")
        .single();
      // unique (section_id, date): another save created it first.
      if (created.error) return fail(created.error.code === "23505" ? STALE : dbErrorMessage(created.error, LABEL));
      registerId = created.data.id;
    }

    // Write only new or changed marks, so marked_by keeps naming whoever set each one.
    const previous = new Map((existing.data?.attendance_records ?? []).map((r) => [r.student_id, r]));
    const markedAt = new Date().toISOString();
    const changed = entries
      .filter((e) => previous.get(e.studentId)?.status !== e.status)
      .map((e) => ({
        id: previous.get(e.studentId)?.id ?? randomUUID(),
        school_id: session.schoolId,
        attendance_id: registerId,
        section_id: sectionId,
        student_id: e.studentId,
        status: e.status,
        marked_by: session.user.id,
        marked_at: markedAt,
      }));
    if (changed.length) {
      const { error } = await supabase.from("attendance_records").upsert(changed, { onConflict: "id" });
      if (error) return failWrite(error);
    }

    const wasSubmitted = existing.data?.status === "submitted";
    if (!wasSubmitted) {
      const { error } = await supabase
        .from("attendance")
        .update({ status: "submitted", submitted_at: markedAt })
        .eq("school_id", session.schoolId)
        .eq("id", registerId);
      if (error) return failWrite(error);
    }

    const alerts = await sendAbsenceAlerts(supabase, session, { date, isToday: date === today, entries });

    const absent = entries.filter((e) => e.status === "absent").length;
    await logActivity(supabase, session, {
      action: wasSubmitted ? "attendance.updated" : "attendance.submitted",
      entityType: "attendance",
      entityId: registerId,
      metadata: { date, section_id: sectionId, students: entries.length, absent, changed: changed.length, notified: alerts.notified },
    });
    await track(supabase, session, "attendance_submitted", { role: session.role, students: entries.length, absent, edit: wasSubmitted });
    return ok({ absent, changed: changed.length, alerts });
  },
});
