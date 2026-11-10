/**
 * School Pulse: turns raw dashboard counts into green / amber / red signals
 * and a one-line verdict. Pure, so the thresholds are unit-tested.
 */
import { ATTENDANCE_RULES } from "./attendance";

export type PulseStatus = "green" | "amber" | "red";
export type PulseSignal = { key: string; label: string; status: PulseStatus; detail: string };

export type DashboardSummary = {
  students_total: number;
  sections_total: number;
  sections_submitted: number;
  marked_today: number;
  present_today: number;
  late_today: number;
  absent_today: number;
  leave_today: number;
  open_tasks: number;
  overdue_tasks: number;
  messages_sent_7d: number;
  deliveries_total_7d: number;
  deliveries_ok_7d: number;
  deliveries_failed_7d: number;
  unanswered_parent_messages: number;
  consecutive_absence_students: number;
  low_attendance_students: number;
  complete_profiles: number;
  incomplete_profiles: number;
  missing_docs_students: number;
};

export const PULSE_RULES = {
  dataCompleteGreen: 85,
  dataCompleteAmber: 60,
  deliveryGreen: 95,
  deliveryAmber: 85,
  overdueAmberMax: 3,
  attentionAmberMax: 5,
} as const;

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);

/** Today's attendance % across submitted registers (late counts as present). */
export function todayRate(s: DashboardSummary): number | null {
  return pct(s.present_today + s.late_today, s.marked_today - s.leave_today);
}

/** Things a principal should act on today. */
export function attentionCount(s: DashboardSummary): number {
  return (
    s.consecutive_absence_students +
    (s.sections_total - s.sections_submitted) +
    s.unanswered_parent_messages +
    s.overdue_tasks
  );
}

export function schoolPulse(s: DashboardSummary): { signals: PulseSignal[]; overall: PulseStatus; verdict: string } {
  const rate = todayRate(s);
  const missingSections = s.sections_total - s.sections_submitted;
  const attendance: PulseSignal = {
    key: "attendance",
    label: "Attendance",
    status:
      rate === null
        ? "amber"
        : rate < ATTENDANCE_RULES.lowRate
          ? "red"
          : rate >= ATTENDANCE_RULES.healthyRate && missingSections === 0
            ? "green"
            : "amber",
    detail:
      rate === null
        ? "No registers submitted yet today"
        : `${rate}% present${missingSections > 0 ? ` · ${missingSections} section${missingSections === 1 ? "" : "s"} pending` : ""}`,
  };

  const completeRate = pct(s.complete_profiles, s.students_total) ?? 100;
  const data: PulseSignal = {
    key: "data",
    label: "Student data",
    status: completeRate >= PULSE_RULES.dataCompleteGreen ? "green" : completeRate >= PULSE_RULES.dataCompleteAmber ? "amber" : "red",
    detail: `${completeRate}% of profiles complete · ${s.missing_docs_students} missing documents`,
  };

  const delivery = pct(s.deliveries_ok_7d, s.deliveries_total_7d);
  const communication: PulseSignal = {
    key: "communication",
    label: "Parent communication",
    status:
      s.unanswered_parent_messages > 0 && (delivery ?? 100) < PULSE_RULES.deliveryAmber
        ? "red"
        : delivery === null
          ? s.unanswered_parent_messages > 0 ? "amber" : "green"
          : delivery >= PULSE_RULES.deliveryGreen && s.unanswered_parent_messages === 0
            ? "green"
            : delivery >= PULSE_RULES.deliveryAmber
              ? "amber"
              : "red",
    detail: `${delivery === null ? "No messages this week" : `${delivery}% delivered (7 days)`} · ${s.unanswered_parent_messages} unanswered`,
  };

  const tasks: PulseSignal = {
    key: "tasks",
    label: "Tasks",
    status: s.overdue_tasks === 0 ? "green" : s.overdue_tasks <= PULSE_RULES.overdueAmberMax ? "amber" : "red",
    detail: `${s.open_tasks} open · ${s.overdue_tasks} overdue`,
  };

  const attentionTotal = attentionCount(s);
  const attention: PulseSignal = {
    key: "attention",
    label: "Attention required",
    status: attentionTotal === 0 ? "green" : attentionTotal <= PULSE_RULES.attentionAmberMax ? "amber" : "red",
    detail: attentionTotal === 0 ? "Nothing needs you right now" : `${attentionTotal} item${attentionTotal === 1 ? "" : "s"} to review`,
  };

  const signals = [attendance, data, communication, tasks, attention];
  const reds = signals.filter((x) => x.status === "red");
  const ambers = signals.filter((x) => x.status === "amber");
  const overall: PulseStatus = reds.length ? "red" : ambers.length ? "amber" : "green";
  const names = (list: PulseSignal[]) => {
    const l = list.filter((x) => x.key !== "attention").map((x) => x.label.toLowerCase());
    return l.length <= 1 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
  };
  const redAreas = names(reds);
  const amberAreas = names(ambers);
  let verdict: string;
  if (overall === "green") verdict = "The school is running smoothly today.";
  else if (overall === "amber") verdict = amberAreas ? `Mostly on track. Keep an eye on ${amberAreas}.` : "Mostly on track.";
  else if (redAreas) verdict = `Act today on ${redAreas}${amberAreas ? `; keep an eye on ${amberAreas}` : ""}.`;
  else verdict = `${attentionTotal} items need your attention today${amberAreas ? `; keep an eye on ${amberAreas}` : ""}.`;
  return { signals, overall, verdict };
}

/**
 * The six command-center KPIs (assumption, pending SPEC.md):
 * - Pending actions  = open tasks + sections still to submit today's attendance
 * - Unresolved issues = unanswered parent messages + students with a consecutive-absence
 *                       streak + overdue tasks
 */
export function dashboardKpis(s: DashboardSummary) {
  const missingSections = Math.max(0, s.sections_total - s.sections_submitted);
  return {
    students: s.students_total,
    attendanceToday: todayRate(s),
    sectionsSubmitted: s.sections_submitted,
    sectionsTotal: s.sections_total,
    absent: s.absent_today,
    late: s.late_today,
    pendingActions: s.open_tasks + missingSections,
    openTasks: s.open_tasks,
    missingSections,
    messagesSent: s.messages_sent_7d,
    deliveryRate: s.deliveries_total_7d > 0 ? Math.round((s.deliveries_ok_7d / s.deliveries_total_7d) * 1000) / 10 : null,
    unresolvedIssues: s.unanswered_parent_messages + s.consecutive_absence_students + s.overdue_tasks,
  };
}

export type AttentionItem = {
  key: string;
  count: number;
  title: string;
  href: string;
  tone: "danger" | "warning" | "caution";
  /** Offer a "Create task" shortcut (prototype until Phase 5). */
  taskable: boolean;
};

/** "Needs attention" list, highest severity first. Items with zero count are dropped. */
export function attentionItems(s: DashboardSummary, rules: { streakDays: number; lowRate: number }): AttentionItem[] {
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const missingSections = Math.max(0, s.sections_total - s.sections_submitted);
  const items: AttentionItem[] = [
    {
      key: "consecutive",
      count: s.consecutive_absence_students,
      title: `${s.consecutive_absence_students} ${plural(s.consecutive_absence_students, "student", "students")} absent ${rules.streakDays}+ days in a row`,
      href: "/students?risk=consecutive",
      tone: "danger",
      taskable: true,
    },
    {
      key: "missing-attendance",
      count: missingSections,
      title: `${missingSections} ${plural(missingSections, "section hasn't", "sections haven't")} submitted attendance today`,
      href: "/classes?attendance=missing",
      tone: "warning",
      taskable: true,
    },
    {
      key: "unanswered",
      count: s.unanswered_parent_messages,
      title: `${s.unanswered_parent_messages} parent ${plural(s.unanswered_parent_messages, "message", "messages")} waiting for a reply`,
      href: "/communication?filter=unanswered",
      tone: "warning",
      taskable: true,
    },
    {
      key: "overdue",
      count: s.overdue_tasks,
      title: `${s.overdue_tasks} overdue ${plural(s.overdue_tasks, "task", "tasks")}`,
      href: "/tasks?filter=overdue",
      tone: "warning",
      taskable: false,
    },
    {
      key: "low-attendance",
      count: s.low_attendance_students,
      title: `${s.low_attendance_students} ${plural(s.low_attendance_students, "student", "students")} below ${rules.lowRate}% attendance`,
      href: "/students?risk=low",
      tone: "caution",
      taskable: true,
    },
    {
      key: "missing-docs",
      count: s.missing_docs_students,
      title: `${s.missing_docs_students} ${plural(s.missing_docs_students, "student is", "students are")} missing documents`,
      href: "/students?profile=missing-docs",
      tone: "caution",
      taskable: true,
    },
    {
      key: "incomplete",
      count: s.incomplete_profiles,
      title: `${s.incomplete_profiles} incomplete student ${plural(s.incomplete_profiles, "profile", "profiles")}`,
      href: "/students?profile=incomplete",
      tone: "caution",
      taskable: true,
    },
  ];
  return items.filter((i) => i.count > 0);
}
