import { ATTENDANCE_RULES, type AttendanceStatus } from "./attendance";
import { addDays } from "./dates";

/** Rules for taking a daily register. */

export const STATUS_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
  { value: "leave", label: "Leave" },
];

/** Oldest date an admin can still correct. */
export function earliestEditableDate(today: string): string {
  return addDays(today, -(ATTENDANCE_RULES.windowDays - 1));
}

/**
 * Whether a register for `date` can be saved. Teachers: today only.
 * Principal and admin: any day in the look-back window. Never the future.
 */
export function canEditRegister(role: string, date: string, today: string): boolean {
  if (date > today) return false;
  if (role === "principal" || role === "admin") return date >= earliestEditableDate(today);
  return role === "teacher" && date === today;
}

/** True when the entries cover each student on the roster exactly once, and nobody else. */
export function matchesRoster(entries: readonly { studentId: string }[], roster: readonly string[]): boolean {
  const ids = new Set(entries.map((e) => e.studentId));
  return ids.size === entries.length && ids.size === roster.length && roster.every((id) => ids.has(id));
}
