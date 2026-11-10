"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { filtersToQuery, type DirectoryFilters } from "../schemas";

type Option = { value: string; label: string };

export const selectClass =
  "h-9 rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50";

/** URL-driven filters: every change updates the query string, so views are shareable. */
export function StudentFilters({
  filters,
  classes,
  sections,
  showAdvanced,
}: {
  filters: DirectoryFilters;
  classes: Option[];
  sections: (Option & { classId: string })[];
  showAdvanced: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(filters.q ?? "");
  const first = useRef(true);

  const apply = (patch: Partial<DirectoryFilters>) =>
    startTransition(() => router.replace(`${pathname}${filtersToQuery(filters, { ...patch, page: undefined })}`, { scroll: false }));

  // Debounced server-side search.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => apply({ q: q.trim() || undefined }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const visibleSections = filters.class ? sections.filter((s) => s.classId === filters.class) : sections;
  const active = Object.entries(filters).some(([k, v]) => v !== undefined && k !== "page" && k !== "sort");

  return (
    <div className={cn("space-y-2 transition-opacity", pending && "opacity-70")} aria-busy={pending}>
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <div className="relative md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name, admission no., roll no., phone…"
            aria-label="Search students"
            className="h-9 w-full rounded-md border bg-background pr-3 pl-8 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
          />
        </div>
        {showAdvanced ? (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <select aria-label="Class" className={selectClass} value={filters.class ?? ""} onChange={(e) => apply({ class: e.target.value || undefined, section: undefined })}>
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            <select aria-label="Section" className={selectClass} value={filters.section ?? ""} onChange={(e) => apply({ section: e.target.value || undefined })}>
              <option value="">All sections</option>
              {visibleSections.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            <select aria-label="Gender" className={selectClass} value={filters.gender ?? ""} onChange={(e) => apply({ gender: (e.target.value || undefined) as DirectoryFilters["gender"] })}>
              <option value="">Any gender</option>
              <option value="female">Girls</option>
              <option value="male">Boys</option>
              <option value="other">Other</option>
            </select>
            <select
              aria-label="Attendance"
              className={selectClass}
              value={filters.risk ? `risk:${filters.risk}` : (filters.attendance ?? "")}
              onChange={(e) => {
                const v = e.target.value;
                apply(
                  v.startsWith("risk:")
                    ? { risk: v.slice(5) as DirectoryFilters["risk"], attendance: undefined }
                    : { attendance: (v || undefined) as DirectoryFilters["attendance"], risk: undefined },
                );
              }}
            >
              <option value="">Any attendance</option>
              <option value="absent-today">Absent today</option>
              <option value="at-risk">At risk</option>
              <option value="risk:consecutive">3+ absences in a row</option>
              <option value="risk:low">Below 80%</option>
            </select>
            <select aria-label="Profile" className={selectClass} value={filters.profile ?? ""} onChange={(e) => apply({ profile: (e.target.value || undefined) as DirectoryFilters["profile"] })}>
              <option value="">Any profile</option>
              <option value="complete">Complete</option>
              <option value="incomplete">Incomplete</option>
              <option value="missing-docs">Missing documents</option>
            </select>
          </div>
        ) : null}
        {active ? (
          <Button
            variant="ghost"
            size="sm"
            className="self-start md:self-auto"
            onClick={() => {
              setQ("");
              startTransition(() => router.replace(pathname, { scroll: false }));
            }}
          >
            <X aria-hidden /> Clear
          </Button>
        ) : null}
      </div>
    </div>
  );
}
