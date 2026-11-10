import { FileUp, SearchX, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PagePagination } from "@/components/ui/page-pagination";
import { StudentFilters } from "@/features/students/components/student-filters";
import { StudentTable } from "@/features/students/components/student-table";
import { getClassOptions, listStudents } from "@/features/students/queries";
import { filtersToQuery, PAGE_SIZE, parseDirectoryFilters } from "@/features/students/schemas";
import { requireRole } from "@/lib/auth";
import { classLabel, sectionLabel } from "@/lib/domain/sections";
import { can, rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Students" };

const FILTER_LABELS: Record<string, string> = {
  "risk=consecutive": "Absent 3+ days in a row",
  "risk=low": "Attendance below 80%",
  "attendance=absent-today": "Absent today",
  "attendance=at-risk": "At risk",
  "profile=incomplete": "Incomplete profiles",
  "profile=missing-docs": "Missing documents",
  "profile=complete": "Complete profiles",
};

export default async function StudentsPage(props: PageProps<"/students">) {
  const session = await requireRole(...rolesFor("students:view"));
  const filters = parseDirectoryFilters(await props.searchParams);
  const isParent = session.role === "parent";
  const [{ rows, total, page, sort }, options] = await Promise.all([listStudents(session, filters), getClassOptions(session)]);

  const preset = [filters.risk && `risk=${filters.risk}`, filters.attendance && `attendance=${filters.attendance}`, filters.profile && `profile=${filters.profile}`]
    .filter(Boolean)
    .map((k) => FILTER_LABELS[k as string])
    .filter(Boolean);
  const hasFilters = Object.entries(filters).some(([k, v]) => v !== undefined && k !== "page" && k !== "sort");

  return (
    <div className="space-y-4">
      <PageHeader
        title={isParent ? "My children" : "Students"}
        description={
          isParent
            ? "Your children at this school."
            : `${total} ${total === 1 ? "student" : "students"}${preset.length ? ` · ${preset.join(" · ")}` : ""}${session.role === "teacher" ? " in your sections" : ""}`
        }
        actions={
          can(session.role, "students:import") ? (
            <Button asChild variant="outline">
              <Link href="/students/import">
                <FileUp aria-hidden /> Import
              </Link>
            </Button>
          ) : null
        }
      />
      {!isParent ? (
        <StudentFilters
          filters={filters}
          showAdvanced
          classes={options.classes.map((c) => ({ value: c.id, label: classLabel(c.name, c.grade) }))}
          sections={options.sections.map((s) => ({ value: s.id, label: sectionLabel(s.className, s.grade, s.name), classId: s.classId }))}
        />
      ) : null}
      {rows.length === 0 ? (
        hasFilters ? (
          <EmptyState icon={SearchX} title="No students match these filters" description="Try a different search or clear the filters." action={<Button asChild variant="outline"><Link href="/students">Clear filters</Link></Button>} />
        ) : (
          <EmptyState
            icon={UsersRound}
            title={isParent ? "No children linked to your account" : session.role === "teacher" ? "No students in your sections yet" : "No students yet"}
            description={isParent ? "Ask the school office to link your child to your account." : "Import students from a spreadsheet to get started."}
          />
        )
      ) : (
        <>
          <StudentTable rows={rows} filters={filters} sort={sort} />
          {total > PAGE_SIZE ? <PagePagination page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => filtersToQuery(filters, { page: p }) || "?"} /> : null}
        </>
      )}
    </div>
  );
}
