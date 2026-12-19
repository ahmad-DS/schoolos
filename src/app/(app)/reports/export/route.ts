import Papa from "papaparse";

import { getSectionsToday } from "@/features/dashboard/queries";
import { getAttendanceReport, getStudentExport, reportRange } from "@/features/reports/queries";
import { requireRole } from "@/lib/auth";
import { safeCell } from "@/lib/csv";
import { attendanceRate } from "@/lib/domain/attendance";
import { sectionLabel } from "@/lib/domain/sections";
import { rolesFor } from "@/lib/rbac/permissions";

/** CSV exports. Office only. */
export async function GET(request: Request) {
  const session = await requireRole(...rolesFor("reports:view"));
  const params = new URL(request.url).searchParams;
  let name: string;
  let rows: Record<string, string | number>[];

  if (params.get("type") === "students") {
    const students = await getStudentExport(session);
    name = "students.csv";
    rows = students.map((s) => ({
      "Admission No": s.admission_no,
      Name: s.full_name,
      Class: sectionLabel(s.class_name, s.grade_level, s.section_name),
      "Roll No": s.roll_no ?? "",
      Status: s.status,
      Parent: s.parent_name ?? "",
      "Parent Phone": s.parent_phone ?? "",
    }));
  } else {
    const { from, to } = reportRange(session, params.get("from"), params.get("to"));
    const [records, sections] = await Promise.all([getAttendanceReport(from, to), getSectionsToday(session)]);
    const labels = new Map(sections.map((s) => [s.section_id, sectionLabel(s.class_name, s.grade_level, s.section_name)]));
    name = `attendance-${from}-to-${to}.csv`;
    rows = records.map((r) => ({
      "Admission No": r.admission_no,
      Name: r.full_name,
      Class: labels.get(r.section_id) ?? "",
      Days: r.marked,
      Present: r.present,
      Absent: r.absent,
      Late: r.late,
      Leave: r.on_leave,
      "Attendance %": attendanceRate({ marked: r.marked, present: r.present, absent: r.absent, late: r.late, leave: r.on_leave }) ?? "",
    }));
  }

  const csv = Papa.unparse(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, safeCell(String(v))]))));
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
