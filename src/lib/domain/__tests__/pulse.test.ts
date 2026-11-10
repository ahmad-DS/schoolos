import { describe, expect, it } from "vitest";

import { attentionCount, attentionItems, dashboardKpis, schoolPulse, todayRate, type DashboardSummary } from "../pulse";

const base: DashboardSummary = {
  students_total: 100,
  sections_total: 10,
  sections_submitted: 10,
  marked_today: 100,
  present_today: 93,
  late_today: 2,
  absent_today: 5,
  leave_today: 0,
  open_tasks: 2,
  overdue_tasks: 0,
  messages_sent_7d: 4,
  deliveries_total_7d: 100,
  deliveries_ok_7d: 98,
  deliveries_failed_7d: 2,
  unanswered_parent_messages: 0,
  consecutive_absence_students: 0,
  low_attendance_students: 0,
  complete_profiles: 95,
  incomplete_profiles: 5,
  missing_docs_students: 1,
};

describe("schoolPulse", () => {
  it("is green on a good day", () => {
    const p = schoolPulse(base);
    expect(p.overall).toBe("green");
    expect(p.verdict).toBe("The school is running smoothly today.");
    expect(todayRate(base)).toBe(95);
  });
  it("turns attendance red below 80%", () => {
    const p = schoolPulse({ ...base, present_today: 70, late_today: 0, absent_today: 30 });
    expect(p.signals.find((s) => s.key === "attendance")?.status).toBe("red");
    expect(p.overall).toBe("red");
    expect(p.verdict).toBe("Act today on attendance.");
  });
  it("keeps attendance amber while sections are still pending", () => {
    expect(schoolPulse({ ...base, sections_submitted: 8 }).signals[0]?.status).toBe("amber");
  });
  it("explains a red driven only by attention items", () => {
    const s = { ...base, consecutive_absence_students: 9 };
    expect(schoolPulse(s).verdict).toBe("9 items need your attention today.");
  });
  it("counts missing sections, streaks, unanswered and overdue as attention", () => {
    const s = { ...base, sections_submitted: 7, consecutive_absence_students: 2, unanswered_parent_messages: 1, overdue_tasks: 1 };
    expect(attentionCount(s)).toBe(7);
    expect(schoolPulse(s).signals.find((x) => x.key === "attention")?.status).toBe("red");
  });
  it("is amber when nothing is submitted yet", () => {
    const p = schoolPulse({ ...base, sections_submitted: 0, marked_today: 0, present_today: 0, late_today: 0, absent_today: 0 });
    expect(p.signals[0]?.status).toBe("amber");
  });
  it("rates data completeness", () => {
    expect(schoolPulse({ ...base, complete_profiles: 50 }).signals.find((s) => s.key === "data")?.status).toBe("red");
    expect(schoolPulse({ ...base, complete_profiles: 70 }).signals.find((s) => s.key === "data")?.status).toBe("amber");
  });
});

describe("dashboardKpis and attentionItems", () => {
  it("derives pending actions and unresolved issues", () => {
    const k = dashboardKpis({ ...base, sections_submitted: 8, open_tasks: 3, unanswered_parent_messages: 2, consecutive_absence_students: 1, overdue_tasks: 1 });
    expect(k).toMatchObject({ pendingActions: 5, unresolvedIssues: 4, missingSections: 2, attendanceToday: 95, deliveryRate: 98 });
  });
  it("lists only non-zero items with deep links", () => {
    const items = attentionItems({ ...base, consecutive_absence_students: 3, missing_docs_students: 0, incomplete_profiles: 0 }, { streakDays: 3, lowRate: 80 });
    expect(items.map((i) => [i.key, i.href])).toEqual([["consecutive", "/students?risk=consecutive"]]);
    expect(items[0]!.title).toBe("3 students absent 3+ days in a row");
  });
});
