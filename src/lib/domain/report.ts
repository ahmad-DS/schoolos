import { attendanceRate, type AttendanceCounts } from "./attendance";

export type ReportRow = { section_id: string; marked: number; present: number; absent: number; late: number; on_leave: number };

/** Totals per section from per-student rows. */
export function summariseBySection(rows: readonly ReportRow[]): Map<string, AttendanceCounts & { rate: number | null }> {
  const totals = new Map<string, AttendanceCounts>();
  for (const r of rows) {
    const t = totals.get(r.section_id) ?? { marked: 0, present: 0, absent: 0, late: 0, leave: 0 };
    t.marked += r.marked;
    t.present += r.present;
    t.absent += r.absent;
    t.late += r.late;
    t.leave += r.on_leave;
    totals.set(r.section_id, t);
  }
  return new Map([...totals].map(([id, c]) => [id, { ...c, rate: attendanceRate(c) }]));
}
