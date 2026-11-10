import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { ImportWizard } from "@/features/import/components/import-wizard";
import { requireRole } from "@/lib/auth";
import { rolesFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Import students" };

export default async function ImportStudentsPage() {
  await requireRole(...rolesFor("students:import"));
  return (
    <div className="space-y-4">
      <Link href="/students" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> Students
      </Link>
      <PageHeader title="Import students" description="Upload a spreadsheet, check every row, then import only the valid ones." />
      <ImportWizard />
    </div>
  );
}
