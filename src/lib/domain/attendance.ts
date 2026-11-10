/**
 * Attendance rules. Thresholds are the single source of truth: SQL functions
 * receive them as parameters (see features/dashboard/queries.ts).
 */
export type AttendanceStatus = "present" | "absent" | "late" | "leave";
export type AttendanceEntry = { date: string; status: AttendanceStatus };

export const ATTENDANCE_RULES = {
  /** Look-back window for rates and risk. */
  windowDays: 30,
  /** Absences in a row (most recent marked days) that trigger follow-up. */
  consecutiveAbsenceDays: 3,
  /** Below this rate (%) a student is at risk ("chronic absence"). */
  lowRate: 80,
  /** Below this rate (%) the risk is critical. */
  criticalRate: 70,
  /** Section/school rates for the pulse. */
  healthyRate: 90,
  watchRate: 85,
} as const;

export type AttendanceCounts = {
  marked: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
};

export function countAttendance(entries: readonly AttendanceEntry[]): AttendanceCounts {
  const c: AttendanceCounts = { marked: 0, present: 0, absent: 0, late: 0, leave: 0 };
  for (const e of entries) {
    c.marked++;
    c[e.status]++;
  }
  return c;
}

/**
 * Attendance % = (present + late) / (marked − leave). Approved leave is
 * excluded from the denominator. Null when there is nothing to measure.
 */
export function attendanceRate(counts: AttendanceCounts): number | null {
  const denominator = counts.marked - counts.leave;
  if (denominator <= 0) return null;
  return Math.round(((counts.present + counts.late) / denominator) * 1000) / 10;
}

/**
 * Number of consecutive absences counting back from the most recent marked
 * day. Any non-absent status (present, late, leave) ends the streak.
 */
export function consecutiveAbsences(entries: readonly AttendanceEntry[]): number {
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
  let streak = 0;
  for (const e of sorted) {
    if (e.status !== "absent") break;
    streak++;
  }
  return streak;
}

export type RiskLevel = "none" | "watch" | "at_risk" | "critical";
export type AttendanceRisk = { level: RiskLevel; reasons: string[] };

export function attendanceRisk(input: { rate: number | null; streak: number; marked: number }): AttendanceRisk {
  const { rate, streak, marked } = input;
  const reasons: string[] = [];
  if (marked === 0 || rate === null) return { level: "none", reasons: ["No attendance recorded yet"] };

  const longStreak = streak >= ATTENDANCE_RULES.consecutiveAbsenceDays;
  if (longStreak) reasons.push(`Absent ${streak} days in a row`);
  if (rate < ATTENDANCE_RULES.lowRate) reasons.push(`Attendance ${rate}% is below ${ATTENDANCE_RULES.lowRate}%`);

  let level: RiskLevel = "none";
  if (rate < ATTENDANCE_RULES.criticalRate || (longStreak && rate < ATTENDANCE_RULES.lowRate)) level = "critical";
  else if (longStreak || rate < ATTENDANCE_RULES.lowRate) level = "at_risk";
  else if (rate < ATTENDANCE_RULES.watchRate || streak > 0) {
    level = "watch";
    reasons.push(streak > 0 ? `Absent on the last marked day` : `Attendance ${rate}% is below ${ATTENDANCE_RULES.watchRate}%`);
  }
  return { level, reasons };
}

export const RISK_LABELS: Record<RiskLevel, string> = {
  none: "On track",
  watch: "Watch",
  at_risk: "At risk",
  critical: "Critical",
};

/** Monthly breakdown (YYYY-MM → counts) for the profile attendance tab. */
export function monthlySummary(entries: readonly AttendanceEntry[]): { month: string; counts: AttendanceCounts; rate: number | null }[] {
  const byMonth = new Map<string, AttendanceEntry[]>();
  for (const e of entries) {
    const month = e.date.slice(0, 7);
    byMonth.set(month, [...(byMonth.get(month) ?? []), e]);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, list]) => {
      const counts = countAttendance(list);
      return { month, counts, rate: attendanceRate(counts) };
    });
}
