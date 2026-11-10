import Link from "next/link";

import { StatusBadge } from "@/components/ui/status-badge";
import { ATTENDANCE_RULES } from "@/lib/domain/attendance";
import { sectionLabel } from "@/lib/domain/sections";
import { cn } from "@/lib/utils";

import type { SectionToday } from "../queries";

export function rateTone(rate: number | null) {
  if (rate === null) return "text-muted-foreground";
  if (rate >= ATTENDANCE_RULES.healthyRate) return "text-success";
  if (rate >= ATTENDANCE_RULES.lowRate) return "text-warning";
  return "text-danger";
}

export function AttendanceByClass({ sections }: { sections: SectionToday[] }) {
  const pending = sections.filter((s) => !s.submitted).length;
  return (
    <section aria-labelledby="by-class-heading" className="rounded-lg border bg-card">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 id="by-class-heading" className="text-sm font-semibold">
          Today&apos;s attendance by class
        </h2>
        <span className="text-xs text-muted-foreground">
          {pending > 0 ? `${pending} not submitted` : "All submitted"}
        </span>
      </div>
      {sections.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No sections set up yet.</p>
      ) : (
        <div className="max-h-[28rem] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="px-4 py-2 text-left font-medium">Section</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Present</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Absent</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sections.map((s) => (
                <tr key={s.section_id} className="relative hover:bg-muted/50">
                  <td className="px-4 py-2">
                    <Link href={`/classes/${s.section_id}`} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
                      {sectionLabel(s.class_name, s.grade_level, s.section_name)}
                    </Link>
                  </td>
                  {s.submitted ? (
                    <>
                      <td className="px-2 py-2 text-right tabular-nums">{s.present + s.late}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{s.absent}</td>
                      <td className={cn("px-4 py-2 text-right font-medium tabular-nums", rateTone(s.attendance_rate))}>
                        {s.attendance_rate === null ? "—" : `${s.attendance_rate}%`}
                      </td>
                    </>
                  ) : (
                    <td colSpan={3} className="px-4 py-2 text-right">
                      <StatusBadge tone="warning">Not submitted</StatusBadge>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
