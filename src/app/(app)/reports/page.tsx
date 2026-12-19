import { ChartColumn, Download } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getSectionsToday } from "@/features/dashboard/queries";
import { getAttendanceReport, reportRange } from "@/features/reports/queries";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import { summariseBySection } from "@/lib/domain/report";
import { sectionLabel } from "@/lib/domain/sections";
import { rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage(props: PageProps<"/reports">) {
  const session = await requireRole(...rolesFor("reports:view"));
  const sp = await props.searchParams;
  const { from, to } = reportRange(session, sp.from, sp.to);
  const [records, sections] = await Promise.all([getAttendanceReport(from, to), getSectionsToday(session)]);
  const totals = summariseBySection(records);
  const rows = sections.flatMap((s) => {
    const t = totals.get(s.section_id);
    return t ? [{ id: s.section_id, label: sectionLabel(s.class_name, s.grade_level, s.section_name), ...t }] : [];
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Reports" description="Attendance by section, and CSV exports." />
      <form className="flex flex-wrap items-end gap-2">
        {([["from", "From", from], ["to", "To", to]] as const).map(([name, label, value]) => (
          <label key={name} className="space-y-1 text-sm">
            <span className="block">{label}</span>
            <Input key={value} type="date" name={name} defaultValue={value} className="h-10 sm:h-9" />
          </label>
        ))}
        <Button type="submit" variant="outline" size="lg">Show</Button>
      </form>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <a href={`/reports/export?type=attendance&from=${from}&to=${to}`} download>
            <Download aria-hidden /> Attendance by student (CSV)
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href="/reports/export?type=students" download>
            <Download aria-hidden /> Student list (CSV)
          </a>
        </Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={ChartColumn} title="No attendance in this period" description="Pick other dates, or submit today's registers." />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                {["Section", "Present", "Absent", "Late", "Leave", "Attendance"].map((h, i) => (
                  <TableHead key={h} scope="col" className={i ? "text-right" : undefined}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableHead scope="row">{r.label}</TableHead>
                  {[r.present, r.absent, r.late, r.leave, r.rate === null ? "—" : `${r.rate}%`].map((v, i) => (
                    <TableCell key={i} className="text-right tabular-nums">{v}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
