import { CalendarCheck, CircleAlert, ListTodo, Send, UserX, UsersRound } from "lucide-react";

import { StatCard } from "@/components/ui/stat-card";
import { ATTENDANCE_RULES } from "@/lib/domain/attendance";
import { dashboardKpis, type DashboardSummary } from "@/lib/domain/pulse";

export function KpiCards({ summary }: { summary: DashboardSummary }) {
  const k = dashboardKpis(summary);
  const rateTone =
    k.attendanceToday === null ? "neutral" : k.attendanceToday >= ATTENDANCE_RULES.healthyRate ? "success" : k.attendanceToday >= ATTENDANCE_RULES.lowRate ? "warning" : "danger";
  return (
    <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-6">
      <StatCard label="Students" value={k.students} hint={`${k.sectionsTotal} sections`} icon={UsersRound} href="/students" />
      <StatCard
        label="Attendance"
        value={k.attendanceToday === null ? "—" : `${k.attendanceToday}%`}
        hint={`Today · ${k.sectionsSubmitted}/${k.sectionsTotal} sections`}
        icon={CalendarCheck}
        tone={rateTone}
        href="/classes"
      />
      <StatCard
        label="Absent"
        value={k.absent}
        hint={k.late ? `${k.late} late` : "No late arrivals"}
        icon={UserX}
        tone={k.absent > 0 ? "warning" : "neutral"}
        href="/students?attendance=absent-today"
      />
      <StatCard
        label="Pending actions"
        value={k.pendingActions}
        hint={`${k.openTasks} tasks · ${k.missingSections} registers`}
        icon={ListTodo}
        tone={k.pendingActions > 0 ? "warning" : "success"}
      />
      <StatCard
        label="Messages sent"
        value={k.messagesSent}
        hint={k.deliveryRate === null ? "Last 7 days" : `${k.deliveryRate}% delivered`}
        icon={Send}
        href="/communication"
      />
      <StatCard
        label="Unresolved issues"
        value={k.unresolvedIssues}
        hint="Replies · streaks · overdue"
        icon={CircleAlert}
        tone={k.unresolvedIssues > 0 ? "danger" : "success"}
      />
    </section>
  );
}
