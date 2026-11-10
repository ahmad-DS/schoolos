import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { AttendanceByClass } from "@/features/dashboard/components/attendance-by-class";
import { KpiCards } from "@/features/dashboard/components/kpi-cards";
import { NeedsAttention } from "@/features/dashboard/components/needs-attention";
import { SchoolPulse } from "@/features/dashboard/components/school-pulse";
import { getDashboard } from "@/features/dashboard/queries";
import { requireSession } from "@/lib/auth";
import { formatLongDate, greeting } from "@/lib/domain/dates";
import { can, homeFor } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await requireSession();
  // Teachers and parents have their own landing views.
  if (!can(session.role, "dashboard:view")) redirect(homeFor(session.role));

  const { today, summary, sections } = await getDashboard(session);
  const firstName = session.user.fullName.replace(/^(dr|mr|mrs|ms)\.?\s+/i, "").split(" ")[0];

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader
        title={`${greeting(session.school.timezone)}, ${firstName}`}
        description={`${formatLongDate(today)} · ${session.school.name}`}
      />
      <KpiCards summary={summary} />
      <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-5">
        <div className="min-w-0 space-y-4 md:space-y-5 lg:col-span-3">
          <SchoolPulse summary={summary} />
          <NeedsAttention summary={summary} />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <AttendanceByClass sections={sections} />
        </div>
      </div>
    </div>
  );
}
