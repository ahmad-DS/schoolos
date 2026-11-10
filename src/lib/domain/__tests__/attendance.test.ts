import { describe, expect, it } from "vitest";

import {
  attendanceRate,
  attendanceRisk,
  consecutiveAbsences,
  countAttendance,
  monthlySummary,
  type AttendanceEntry,
} from "../attendance";

const e = (date: string, status: AttendanceEntry["status"]): AttendanceEntry => ({ date, status });

describe("attendanceRate", () => {
  it("counts late as present and excludes leave from the denominator", () => {
    const c = countAttendance([e("2026-11-01", "present"), e("2026-11-02", "late"), e("2026-11-03", "absent"), e("2026-11-04", "leave")]);
    expect(attendanceRate(c)).toBe(66.7);
  });
  it("returns null with nothing measurable", () => {
    expect(attendanceRate(countAttendance([]))).toBeNull();
    expect(attendanceRate(countAttendance([e("2026-11-01", "leave")]))).toBeNull();
  });
  it("is 100 when always present", () => {
    expect(attendanceRate(countAttendance([e("2026-11-01", "present"), e("2026-11-02", "present")]))).toBe(100);
  });
});

describe("consecutiveAbsences", () => {
  it("counts back from the latest marked day regardless of input order", () => {
    expect(
      consecutiveAbsences([e("2026-11-03", "absent"), e("2026-11-01", "present"), e("2026-11-04", "absent"), e("2026-11-02", "absent")]),
    ).toBe(3);
  });
  it("is 0 when the latest day is not an absence", () => {
    expect(consecutiveAbsences([e("2026-11-01", "absent"), e("2026-11-02", "late")])).toBe(0);
  });
  it("treats leave as breaking the streak", () => {
    expect(consecutiveAbsences([e("2026-11-01", "absent"), e("2026-11-02", "leave"), e("2026-11-03", "absent")])).toBe(1);
  });
  it("counts every day when all are absences", () => {
    expect(consecutiveAbsences([e("2026-11-01", "absent"), e("2026-11-02", "absent")])).toBe(2);
  });
});

describe("attendanceRisk", () => {
  it("is none with no data", () => {
    expect(attendanceRisk({ rate: null, streak: 0, marked: 0 }).level).toBe("none");
  });
  it("is on track for a healthy student", () => {
    expect(attendanceRisk({ rate: 96, streak: 0, marked: 20 })).toEqual({ level: "none", reasons: [] });
  });
  it("watches a dip below 85%", () => {
    expect(attendanceRisk({ rate: 82, streak: 0, marked: 20 }).level).toBe("watch");
  });
  it("flags 3+ consecutive absences as at risk", () => {
    const r = attendanceRisk({ rate: 88, streak: 3, marked: 20 });
    expect(r.level).toBe("at_risk");
    expect(r.reasons).toContain("Absent 3 days in a row");
  });
  it("flags low attendance as at risk", () => {
    expect(attendanceRisk({ rate: 75, streak: 0, marked: 20 }).level).toBe("at_risk");
  });
  it("is critical below 70% or with a streak plus low attendance", () => {
    expect(attendanceRisk({ rate: 65, streak: 0, marked: 20 }).level).toBe("critical");
    expect(attendanceRisk({ rate: 76, streak: 4, marked: 20 }).level).toBe("critical");
  });
});

describe("monthlySummary", () => {
  it("groups by month, newest first", () => {
    const s = monthlySummary([e("2026-10-30", "absent"), e("2026-11-01", "present"), e("2026-11-02", "present")]);
    expect(s.map((m) => m.month)).toEqual(["2026-11", "2026-10"]);
    expect(s[0]!.rate).toBe(100);
    expect(s[1]!.counts.absent).toBe(1);
  });
});
