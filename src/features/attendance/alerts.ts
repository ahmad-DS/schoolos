import "server-only";

import { createHash } from "node:crypto";

import type { Session } from "@/lib/auth";
import { alertMessage, nextAlert, type AlertKind } from "@/lib/domain/absence-alerts";
import type { AttendanceStatus } from "@/lib/domain/attendance";
import type { ServerSupabase } from "@/lib/supabase/server";

export type AlertResult = {
  /** Students whose parents can read the new message in the app. */
  notified: number;
  /** Students with a new alert but no parent who has an app account. */
  unreachable: number;
  failed: boolean;
};

/** A stable UUID for a key, so sending the same alert twice writes one row. */
function idFor(...parts: (string | number)[]): string {
  const h = createHash("sha256").update(parts.join("|")).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

type Audience = { kind?: AlertKind; seq?: number };

/**
 * Send whatever alerts a saved register now calls for, as the signed-in user
 * (RLS applies). Never throws: the register is already saved.
 */
export async function sendAbsenceAlerts(
  supabase: ServerSupabase,
  session: Pick<Session, "schoolId" | "user">,
  input: { date: string; isToday: boolean; entries: { studentId: string; status: AttendanceStatus }[] },
): Promise<AlertResult> {
  const result: AlertResult = { notified: 0, unreachable: 0, failed: false };
  try {
    const { date, isToday, entries } = input;
    const ids = entries.map((e) => e.studentId);
    const history = await supabase
      .from("messages")
      .select("id, student_id, audience")
      .eq("school_id", session.schoolId)
      .in("student_id", ids)
      .contains("audience", { alertDate: date });
    if (history.error) throw history.error;

    const latest = new Map<string, { id: string; kind: AlertKind; seq: number }>();
    for (const m of history.data) {
      const { kind, seq } = m.audience as Audience;
      if (!m.student_id || !kind || seq === undefined) continue;
      if (seq >= (latest.get(m.student_id)?.seq ?? 0)) latest.set(m.student_id, { id: m.id, kind, seq });
    }

    const [students, links] = await Promise.all([
      supabase.from("students").select("id, first_name, last_name").eq("school_id", session.schoolId).in("id", ids),
      supabase.from("student_parents").select("student_id, parents(id, user_id)").eq("school_id", session.schoolId).in("student_id", ids),
    ]);
    if (students.error) throw students.error;
    if (links.error) throw links.error;

    const now = new Date().toISOString();
    for (const { studentId, status } of entries) {
      const last = latest.get(studentId);
      const kind = nextAlert({ status, isToday, last: last?.kind ?? null });
      // Nothing new, but the last message may still lack recipients after a failed send.
      if (!kind && !last) continue;

      const parents = links.data.flatMap((l) => (l.student_id === studentId && l.parents ? [l.parents] : []));
      let content = { subject: "", body: "" };
      const messageId = kind ? idFor(session.schoolId, studentId, date, (last?.seq ?? 0) + 1) : last!.id;
      if (kind) {
        const student = students.data.find((s) => s.id === studentId)!;
        const name = `${student.first_name} ${student.last_name ?? ""}`.trim();
        content = alertMessage(kind, { name, date, status });
        const { error } = await supabase.from("messages").upsert(
          {
            id: messageId,
            school_id: session.schoolId,
            student_id: studentId,
            channel: "in_app",
            ...content,
            audience: { type: "students", ids: [studentId], kind, alertDate: date, seq: (last?.seq ?? 0) + 1 },
            status: "sent",
            sent_at: now,
            created_by: session.user.id,
          },
          { onConflict: "id", ignoreDuplicates: true },
        );
        if (error) throw error;
      }

      if (parents.length) {
        // A parent without an account can't see in-app messages: leave theirs pending.
        const { error } = await supabase.from("message_recipients").upsert(
          parents.map((p) => ({
            id: idFor(messageId, p.id),
            school_id: session.schoolId,
            message_id: messageId,
            parent_id: p.id,
            student_id: studentId,
            status: p.user_id ? ("delivered" as const) : ("pending" as const),
            delivered_at: p.user_id ? now : null,
          })),
          { onConflict: "id", ignoreDuplicates: true },
        );
        if (error) throw error;
      }

      if (kind) {
        const inbox = parents.flatMap((p) => (p.user_id ? [p.user_id] : []));
        if (inbox.length) {
          // Plain insert: staff may add notifications but not read other people's.
          const { error } = await supabase.from("notifications").insert(
            inbox.map((userId) => ({
              school_id: session.schoolId,
              user_id: userId,
              type: `attendance.${kind}`,
              title: kind === "absent" ? "Absence alert" : "Attendance correction",
              body: content.body,
              link: "/portal",
            })),
          );
          if (error) console.error("[alerts] failed to notify", error.message);
        }
        if (parents.some((p) => p.user_id)) result.notified++;
        else result.unreachable++;
      }
    }
  } catch (error) {
    console.error("[alerts] failed to send absence alerts", error);
    result.failed = true;
  }
  return result;
}
