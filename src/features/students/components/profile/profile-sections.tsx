import { ArrowDownLeft, ArrowUpRight, CircleAlert, CircleCheck, Clock, FileWarning, MessageSquare, Phone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import {
  ATTENDANCE_RULES,
  attendanceRate,
  attendanceRisk,
  consecutiveAbsences,
  countAttendance,
  monthlySummary,
  RISK_LABELS,
  type RiskLevel,
} from "@/lib/domain/attendance";
import { addDays, dateRange, formatDate, formatInstant, isSunday } from "@/lib/domain/dates";
import { DOCUMENT_LABELS, profileCompleteness, type ProfileFlags } from "@/lib/domain/profile-completeness";
import { cn } from "@/lib/utils";

import type { StudentProfile } from "../../queries";

import { CompleteProfileButton } from "./complete-profile-button";
import { DocumentActions } from "./document-actions";
import type { EditableStudent } from "./student-form";

export function Card({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border bg-card", className)}>
      <div className="flex min-h-12 items-center justify-between gap-2 border-b px-4 py-2.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

const RISK_TONE: Record<RiskLevel, StatusTone> = { none: "success", watch: "caution", at_risk: "warning", critical: "danger" };
const DOC_TONE: Record<string, StatusTone> = { verified: "success", submitted: "accent", missing: "danger", rejected: "danger" };
const DOC_WORD: Record<string, string> = { verified: "Verified", submitted: "Received", missing: "Missing", rejected: "Rejected" };

/** Last-30-days attendance in the window used everywhere else. */
export function window30(profile: StudentProfile) {
  const from = addDays(profile.today, -(ATTENDANCE_RULES.windowDays - 1));
  const entries = profile.attendance.filter((a) => a.date >= from);
  const counts = countAttendance(entries);
  const rate = attendanceRate(counts);
  const streak = consecutiveAbsences(entries);
  return { entries, counts, rate, streak, risk: attendanceRisk({ rate, streak, marked: counts.marked }) };
}

export function completenessOf(profile: StudentProfile) {
  const m = profile.metrics;
  const flags: ProfileFlags = {
    has_photo: !!profile.student.photo_path,
    has_dob: !!profile.student.date_of_birth,
    has_gender: !!profile.student.gender,
    has_address: !!profile.student.address?.trim(),
    has_blood_group: !!profile.student.blood_group,
    has_emergency_contact: !!profile.student.emergency_contact_name && !!profile.student.emergency_contact_phone,
    has_parent: profile.parents.length > 0,
    has_parent_phone: profile.parents.some((p) => !!p.phone),
    has_parent_email: profile.parents.some((p) => !!p.email),
    docs_missing: m?.docs_missing ?? profile.documents.filter((d) => d.status === "missing" || d.status === "rejected").length,
  };
  return profileCompleteness(flags);
}

const FORM_FIELD_FOR: Record<string, string[]> = {
  date_of_birth: ["date_of_birth"],
  gender: ["gender"],
  address: ["address"],
  blood_group: ["blood_group"],
  emergency_contact: ["emergency_contact_name", "emergency_contact_phone"],
};

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------
export function OverviewTab({ profile, editable, canManage, canMessage }: { profile: StudentProfile; editable: EditableStudent; canManage: boolean; canMessage: boolean }) {
  const c = completenessOf(profile);
  const w = window30(profile);
  const latest = profile.communication[0];
  const missingDocs = profile.documents.filter((d) => d.status === "missing" || d.status === "rejected");
  const highlight = c.missing.flatMap((m) => FORM_FIELD_FOR[m.key] ?? []);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card
        title="Profile completeness"
        action={canManage && c.missing.length > 0 ? <CompleteProfileButton student={editable} highlight={highlight} /> : null}
      >
        <div className="flex items-baseline justify-between">
          <span className="text-2xl font-semibold tabular-nums">{c.percent}%</span>
          <span className="text-xs text-muted-foreground">
            {c.done} of {c.total} items
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={c.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
          <div className={cn("h-full rounded-full", c.percent === 100 ? "bg-success" : c.percent >= 70 ? "bg-warning" : "bg-danger")} style={{ width: `${c.percent}%` }} />
        </div>
        {c.missing.length ? (
          <ul className="mt-3 space-y-1.5">
            {c.missing.map((m) => (
              <li key={m.key} className="flex items-center gap-2 text-sm">
                <CircleAlert className="size-4 text-warning" aria-hidden /> {m.label}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 flex items-center gap-2 text-sm text-success">
            <CircleCheck className="size-4" aria-hidden /> Profile complete
          </p>
        )}
      </Card>

      <Card
        title="Attendance risk"
        action={<StatusBadge tone={RISK_TONE[w.risk.level]}>{RISK_LABELS[w.risk.level]}</StatusBadge>}
      >
        <dl className="grid grid-cols-3 gap-3">
          <Stat label="30-day attendance" value={w.rate === null ? "—" : `${w.rate}%`} tone={w.rate === null ? undefined : w.rate < ATTENDANCE_RULES.lowRate ? "danger" : w.rate < ATTENDANCE_RULES.healthyRate ? "warning" : "success"} />
          <Stat label="Absent days" value={w.counts.absent} />
          <Stat label="Absent in a row" value={w.streak} tone={w.streak >= ATTENDANCE_RULES.consecutiveAbsenceDays ? "danger" : undefined} />
        </dl>
        {w.risk.reasons.length ? (
          <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
            {w.risk.reasons.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {canMessage ? (
            <Button asChild size="sm" variant="outline">
              <Link href={`/communication?student=${profile.student.id}`}>
                <Phone aria-hidden /> Contact parent
              </Link>
            </Button>
          ) : null}
          <Link href={`/students/${profile.student.id}?tab=attendance`} className="text-sm text-primary hover:underline">
            View attendance
          </Link>
        </div>
      </Card>

      <Card title="Latest communication" action={<Link href={`/students/${profile.student.id}?tab=communication`} className="text-xs text-primary hover:underline">View all</Link>}>
        {latest ? <MessageItem m={latest} timeZone={profile.timeZone} /> : <p className="text-sm text-muted-foreground">No messages about this student yet.</p>}
      </Card>

      <Card title="Documents" action={<Link href={`/students/${profile.student.id}?tab=documents`} className="text-xs text-primary hover:underline">Manage</Link>}>
        {missingDocs.length ? (
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-danger">
            <FileWarning className="size-4" aria-hidden /> {missingDocs.length} missing {missingDocs.length === 1 ? "document" : "documents"}
          </p>
        ) : (
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-success">
            <CircleCheck className="size-4" aria-hidden /> All required documents received
          </p>
        )}
        <ul className="space-y-1.5">
          {profile.documents.map((d) => (
            <li key={d.type} className="flex items-center justify-between gap-2 text-sm">
              <span>{DOCUMENT_LABELS[d.type]}</span>
              <StatusBadge tone={DOC_TONE[d.status] ?? "neutral"}>{DOC_WORD[d.status] ?? d.status}</StatusBadge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: "danger" | "warning" | "success" }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 text-xl font-semibold tabular-nums", tone === "danger" && "text-danger", tone === "warning" && "text-warning", tone === "success" && "text-success")}>{value}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Parents
// ---------------------------------------------------------------------------
const Missing = ({ what }: { what: string }) => <span className="text-warning">No {what}</span>;

export function ParentsTab({ profile }: { profile: StudentProfile }) {
  const s = profile.student;
  const byRelation = (r: string) => profile.parents.filter((p) => p.relation === r);
  const slots: { label: string; people: typeof profile.parents; required: boolean }[] = [
    { label: "Father", people: byRelation("father"), required: true },
    { label: "Mother", people: byRelation("mother"), required: true },
    { label: "Guardian", people: [...byRelation("guardian"), ...byRelation("other")], required: false },
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {slots.map((slot) => (
        <Card key={slot.label} title={slot.label}>
          {slot.people.length === 0 ? (
            <p className="text-sm text-muted-foreground">{slot.required ? <Missing what={`${slot.label.toLowerCase()} on record`} /> : "None on record"}</p>
          ) : (
            <ul className="space-y-3">
              {slot.people.map((p) => (
                <li key={p.id} className="text-sm">
                  <p className="font-medium">
                    {p.full_name} {p.is_primary ? <StatusBadge tone="accent" className="ml-1">Primary contact</StatusBadge> : null}
                  </p>
                  <p className="mt-1 tabular-nums">{p.phone ?? <Missing what="phone number" />}</p>
                  <p className="break-all">{p.email ?? <Missing what="email" />}</p>
                  {p.occupation ? <p className="text-muted-foreground">{p.occupation}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
      <Card title="Emergency contact">
        {s.emergency_contact_name ? (
          <div className="text-sm">
            <p className="font-medium">
              {s.emergency_contact_name}
              {s.emergency_contact_relation ? <span className="font-normal text-muted-foreground"> · {s.emergency_contact_relation}</span> : null}
            </p>
            <p className="mt-1 tabular-nums">{s.emergency_contact_phone ?? <Missing what="phone number" />}</p>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm font-medium text-danger">
            <CircleAlert className="size-4" aria-hidden /> No emergency contact on record
          </p>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------
const CELL: Record<string, string> = {
  present: "bg-success",
  late: "bg-caution",
  absent: "bg-danger",
  leave: "bg-primary/40",
};

export function AttendanceTab({ profile }: { profile: StudentProfile }) {
  const w = window30(profile);
  const byDate = new Map(profile.attendance.map((a) => [a.date, a]));
  const days = dateRange(profile.today, ATTENDANCE_RULES.windowDays);
  const months = monthlySummary(profile.attendance);
  return (
    <div className="space-y-4">
      <Card title="Last 30 days">
        <div className="flex flex-wrap gap-1" role="list" aria-label="Daily attendance, last 30 days">
          {days.map((d) => {
            const e = byDate.get(d);
            const label = `${formatDate(d)}: ${e ? e.status : isSunday(d) ? "Sunday" : "not marked"}${e?.remarks ? ` (${e.remarks})` : ""}`;
            return (
              <span
                key={d}
                role="listitem"
                title={label}
                aria-label={label}
                className={cn("size-6 rounded-sm sm:size-7", e ? CELL[e.status] : isSunday(d) ? "bg-muted/60" : "border border-dashed bg-background")}
              />
            );
          })}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {[["Present", "bg-success"], ["Late", "bg-caution"], ["Absent", "bg-danger"], ["Leave", "bg-primary/40"], ["Sunday / holiday", "bg-muted/60"]].map(([l, c]) => (
            <li key={l} className="flex items-center gap-1.5">
              <span className={cn("size-3 rounded-sm", c)} aria-hidden /> {l}
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Attendance" value={w.rate === null ? "—" : `${w.rate}%`} />
          <Stat label="Present" value={w.counts.present} />
          <Stat label="Absent" value={w.counts.absent} />
          <Stat label="Late" value={w.counts.late} />
          <Stat label="Leave" value={w.counts.leave} />
        </dl>
      </Card>
      <Card title="Monthly summary">
        {months.length === 0 ? (
          <p className="text-sm text-muted-foreground">No attendance has been recorded yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="py-2 text-left font-medium">Month</th>
                <th scope="col" className="py-2 text-right font-medium">Days</th>
                <th scope="col" className="py-2 text-right font-medium">Absent</th>
                <th scope="col" className="py-2 text-right font-medium">Late</th>
                <th scope="col" className="py-2 text-right font-medium">Leave</th>
                <th scope="col" className="py-2 text-right font-medium">%</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {months.map((m) => (
                <tr key={m.month}>
                  <td className="py-2">{new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m.month}-01T00:00:00Z`))}</td>
                  <td className="py-2 text-right tabular-nums">{m.counts.marked}</td>
                  <td className="py-2 text-right tabular-nums">{m.counts.absent}</td>
                  <td className="py-2 text-right tabular-nums">{m.counts.late}</td>
                  <td className="py-2 text-right tabular-nums">{m.counts.leave}</td>
                  <td className="py-2 text-right font-medium tabular-nums">{m.rate === null ? "—" : `${m.rate}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Communication
// ---------------------------------------------------------------------------
const CHANNEL: Record<string, string> = { sms: "SMS", whatsapp: "WhatsApp", email: "Email", in_app: "App" };

function MessageItem({ m, timeZone }: { m: StudentProfile["communication"][number]; timeZone: string }) {
  const inbound = m.direction === "inbound";
  return (
    <div className="flex gap-3">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full", inbound ? "bg-warning-soft text-warning" : "bg-accent text-accent-foreground")}>
        {inbound ? <ArrowDownLeft className="size-4" aria-hidden /> : <ArrowUpRight className="size-4" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">{inbound ? "From parent" : (m.subject ?? "Message")}</span>
          <span className="text-xs text-muted-foreground">
            {CHANNEL[m.channel] ?? m.channel} · {m.at ? formatInstant(m.at, timeZone) : "Draft"}
          </span>
          {inbound ? (
            m.replied_at ? <StatusBadge tone="success">Replied</StatusBadge> : <StatusBadge tone="warning">Awaiting reply</StatusBadge>
          ) : m.delivery ? (
            <StatusBadge tone={m.delivery === "failed" ? "danger" : m.delivery === "read" ? "success" : "neutral"}>{m.delivery}</StatusBadge>
          ) : null}
        </div>
        <p className="mt-1 text-muted-foreground">{m.body}</p>
      </div>
    </div>
  );
}

export function CommunicationTab({ profile }: { profile: StudentProfile }) {
  return (
    <Card title="Communication history">
      {profile.communication.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <MessageSquare className="size-5 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground">No messages about this student yet.</p>
        </div>
      ) : (
        <ol className="space-y-4">
          {profile.communication.map((m) => (
            <li key={`${m.direction}-${m.id}`}>
              <MessageItem m={m} timeZone={profile.timeZone} />
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------
export function DocumentsTab({ profile, canManage }: { profile: StudentProfile; canManage: boolean }) {
  return (
    <Card title="Required documents" action={<span className="text-xs text-muted-foreground">PDF, JPG or PNG · max 5 MB</span>}>
      <ul className="divide-y">
        {profile.documents.map((d) => (
          <li key={d.type} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium">
                {DOCUMENT_LABELS[d.type]} <StatusBadge tone={DOC_TONE[d.status] ?? "neutral"}>{DOC_WORD[d.status] ?? d.status}</StatusBadge>
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="size-3" aria-hidden />
                {d.status === "missing" ? "Not received" : d.verified_at ? `Verified ${formatInstant(d.verified_at, profile.timeZone)}` : d.updated_at ? `Received ${formatInstant(d.updated_at, profile.timeZone)}` : "Received"}
              </p>
            </div>
            <DocumentActions studentId={profile.student.id} type={d.type} label={DOCUMENT_LABELS[d.type]} hasFile={!!d.file_path} canManage={canManage} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------
const ACTION_TEXT: Record<string, string> = {
  "student.updated": "updated details",
  "student.photo_updated": "updated the photo",
  "student.photo_removed": "removed the photo",
  "student.document_uploaded": "uploaded a document",
  "student.document_removed": "deleted a document",
};

export function ActivityTab({ profile }: { profile: StudentProfile }) {
  return (
    <Card title="Activity">
      {profile.activity.length === 0 ? (
        <p className="text-sm text-muted-foreground">No changes recorded for this student yet.</p>
      ) : (
        <ol className="space-y-3">
          {profile.activity.map((a) => {
            const meta = (a.metadata ?? {}) as { fields?: string[]; document_type?: keyof typeof DOCUMENT_LABELS };
            const who = (a.users as { full_name: string } | null)?.full_name || "Someone";
            return (
              <li key={a.id} className="text-sm">
                <span className="font-medium">{who}</span> {ACTION_TEXT[a.action] ?? a.action}
                {meta.fields?.length ? <span className="text-muted-foreground">: {meta.fields.join(", ").replaceAll("_", " ")}</span> : null}
                {meta.document_type ? <span className="text-muted-foreground">: {DOCUMENT_LABELS[meta.document_type]}</span> : null}
                <span className="block text-xs text-muted-foreground">
                  {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: profile.timeZone }).format(new Date(a.created_at))}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
