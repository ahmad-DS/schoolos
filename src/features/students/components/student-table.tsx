import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";

import { StatusBadge } from "@/components/ui/status-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { completenessFromMissingCount } from "@/lib/domain/profile-completeness";
import { sectionLabel } from "@/lib/domain/sections";
import { cn } from "@/lib/utils";

import type { DirectoryRow } from "../queries";
import { filtersToQuery, type DirectoryFilters } from "../schemas";

import { RiskBadge } from "./risk-badge";

function rateClass(rate: number | null) {
  if (rate === null) return "text-muted-foreground";
  if (rate >= 90) return "text-success";
  if (rate >= 80) return "text-warning";
  return "text-danger";
}

function SortHeader({ label, field, filters, sort }: { label: string; field: "name" | "attendance"; filters: DirectoryFilters; sort: string }) {
  const active = sort.replace("-", "") === field;
  const desc = sort.startsWith("-");
  const next = active && !desc ? `-${field}` : field;
  const Icon = !active ? ArrowUpDown : desc ? ArrowDown : ArrowUp;
  return (
    <Link
      href={filtersToQuery(filters, { sort: next as DirectoryFilters["sort"], page: undefined }) || "?"}
      scroll={false}
      className="inline-flex items-center gap-1 hover:text-foreground"
      aria-label={`Sort by ${label}${active ? (desc ? ", currently descending" : ", currently ascending") : ""}`}
    >
      {label}
      <Icon className={cn("size-3", active ? "text-foreground" : "opacity-50")} aria-hidden />
    </Link>
  );
}

function Profile({ missing }: { missing: number }) {
  const pct = completenessFromMissingCount(missing);
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full rounded-full", pct === 100 ? "bg-success" : pct >= 70 ? "bg-warning" : "bg-danger")} style={{ width: `${pct}%` }} />
      </div>
      <span className="tabular-nums">{pct}%</span>
    </div>
  );
}

export function StudentTable({ rows, filters, sort }: { rows: DirectoryRow[]; filters: DirectoryFilters; sort: string }) {
  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-lg border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="border-b text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">
                <SortHeader label="Student" field="name" filters={filters} sort={sort} />
              </th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Admission No.</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Class</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                <SortHeader label="Attendance" field="attendance" filters={filters} sort={sort} />
              </th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Parent</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Profile</th>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id} className="relative hover:bg-muted/50">
                <td className="px-4 py-2">
                  <Link href={`/students/${r.id}`} className="flex items-center gap-2.5 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
                    <UserAvatar name={r.full_name} src={r.photo_url} className="size-7" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.full_name}</span>
                      {r.roll_no ? <span className="block text-xs text-muted-foreground">Roll {r.roll_no}</span> : null}
                    </span>
                  </Link>
                </td>
                <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.admission_no}</td>
                <td className="px-3 py-2 whitespace-nowrap">{sectionLabel(r.class_name, r.grade_level, r.section_name)}</td>
                <td className={cn("px-3 py-2 text-right font-medium tabular-nums", rateClass(r.attendance_rate))}>
                  {r.attendance_rate === null ? "—" : `${r.attendance_rate}%`}
                </td>
                <td className="max-w-48 px-3 py-2">
                  <span className="block truncate">{r.parent_name ?? <span className="text-danger">No parent linked</span>}</span>
                  {r.parent_phone ? <span className="block text-xs text-muted-foreground tabular-nums">{r.parent_phone}</span> : null}
                </td>
                <td className="px-3 py-2">
                  <Profile missing={r.profile_missing_count} />
                </td>
                <td className="px-4 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {r.status !== "active" ? <StatusBadge tone="neutral">{r.status}</StatusBadge> : <RiskBadge rate={r.attendance_rate} streak={r.absence_streak} marked={r.marked_days} />}
                    {r.today_status === "absent" ? <StatusBadge tone="danger">Absent today</StatusBadge> : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="divide-y rounded-lg border bg-card md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/students/${r.id}`} className="flex items-center gap-3 px-3 py-3 active:bg-muted/60">
              <UserAvatar name={r.full_name} src={r.photo_url} className="size-9" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{r.full_name}</span>
                  <span className={cn("shrink-0 text-sm font-medium tabular-nums", rateClass(r.attendance_rate))}>
                    {r.attendance_rate === null ? "—" : `${r.attendance_rate}%`}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate">
                    {sectionLabel(r.class_name, r.grade_level, r.section_name)} · {r.admission_no}
                  </span>
                  <span className="shrink-0">Profile {completenessFromMissingCount(r.profile_missing_count)}%</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <RiskBadge rate={r.attendance_rate} streak={r.absence_streak} marked={r.marked_days} />
                  {r.today_status === "absent" ? <StatusBadge tone="danger">Absent today</StatusBadge> : null}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
