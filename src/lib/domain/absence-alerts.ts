import type { AttendanceStatus } from "./attendance";
import { formatDate } from "./dates";

/** Rules for telling parents about absences (ADR-0014). */

export type AlertKind = "absent" | "correction";

/**
 * The alert a student's parents are owed after a save, given the last one sent
 * for that date. Absences are only announced on the day itself; a correction
 * goes out whenever an announced absence turns out to be wrong.
 */
export function nextAlert(input: { status: AttendanceStatus; isToday: boolean; last: AlertKind | null }): AlertKind | null {
  if (input.status === "absent") return input.isToday && input.last !== "absent" ? "absent" : null;
  return input.last === "absent" ? "correction" : null;
}

const CORRECTED: Record<Exclude<AttendanceStatus, "absent">, string> = {
  present: "present",
  late: "late",
  leave: "on leave",
};

export function alertMessage(kind: AlertKind, input: { name: string; date: string; status: AttendanceStatus }) {
  const date = formatDate(input.date);
  if (kind === "absent" || input.status === "absent") {
    return {
      subject: "Absence alert",
      body: `${input.name} was marked absent on ${date}. Please contact the school if this is unexpected.`,
    };
  }
  return {
    subject: "Attendance correction",
    body: `Correction: ${input.name} was not absent on ${date}. They are now marked ${CORRECTED[input.status]}.`,
  };
}
