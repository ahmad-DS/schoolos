import { ArrowDownLeft, ArrowUpRight, MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ActionForm } from "@/components/forms/action-form";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { StatusBadge } from "@/components/ui/status-badge";
import { replyToMessage } from "@/features/communication/actions";
import { listClassGroups } from "@/features/classes/queries";
import { ParentComposer, StaffComposer } from "@/features/communication/components/composer";
import { listStudents } from "@/features/students/queries";
import { Input } from "@/components/ui/input";
import { getMessageStudent, listMessages, type MessageFilter } from "@/features/communication/queries";
import { requireRole } from "@/lib/auth";
import { formatInstant } from "@/lib/domain/dates";
import { sectionLabel } from "@/lib/domain/sections";
import { can, rolesFor } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Communication" };

const CHANNEL: Record<string, string> = { sms: "SMS", whatsapp: "WhatsApp", email: "Email", in_app: "App" };

export default async function CommunicationPage(props: PageProps<"/communication">) {
  const session = await requireRole(...rolesFor("communication:view"));
  const sp = await props.searchParams;
  const filter: MessageFilter = sp.filter === "unanswered" || sp.filter === "sent" ? sp.filter : "all";
  const messages = await listMessages(session, filter);
  const isParent = session.role === "parent";
  const children = isParent ? (await listStudents(session, { sort: "name" })).rows.map((r) => ({ id: r.id, name: r.full_name })) : [];
  const [groups, student] = isParent
    ? [[], null]
    : await Promise.all([listClassGroups(session), typeof sp.student === "string" ? getMessageStudent(session, sp.student) : null]);
  const sections = groups.flatMap((g) => g.sections).map((s) => ({ id: s.section_id, name: sectionLabel(s.class_name, s.grade_level, s.section_name) }));

  return (
    <div className="space-y-4">
      <PageHeader
        title={isParent ? "Messages" : "Communication"}
        description={isParent ? "Messages from the school, and yours to them." : "Messages to and from parents, in the app."}
      />
      {isParent ? (
        children.length ? <ParentComposer options={children} /> : null
      ) : can(session.role, "communication:send") ? (
        <StaffComposer
          sections={sections}
          student={student ? { id: student.id, name: `${student.first_name} ${student.last_name ?? ""}`.trim() } : null}
          canMessageSchool={can(session.role, "classes:manage")}
        />
      ) : null}
      {!isParent ? (
        <FilterTabs
          base="/communication"
          active={filter}
          options={[
            { value: "all", label: "All" },
            { value: "unanswered", label: "Awaiting reply" },
            { value: "sent", label: "Sent by school" },
          ]}
        />
      ) : null}
      {messages.length === 0 ? (
        <EmptyState icon={MessageSquare} title={filter === "unanswered" ? "No parent messages are waiting for a reply" : "No messages yet"} description={filter === "unanswered" ? "You're all caught up." : "Messages from and to parents appear here."} />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {messages.map((m) => {
            const inbound = m.direction === "inbound";
            const student = m.students;
            const sender = m.sender?.full_name;
            // RLS hides students outside a teacher's sections, and the database refuses those replies.
            const canReply = !isParent && inbound && !m.replied_at && (!!student || can(session.role, "classes:manage"));
            return (
              <li key={m.id} className="flex gap-3 px-4 py-3">
                <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full", inbound ? "bg-warning-soft text-warning" : "bg-accent text-accent-foreground")}>
                  {inbound ? <ArrowDownLeft className="size-4" aria-hidden /> : <ArrowUpRight className="size-4" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{inbound ? `From ${sender ?? "a parent"}` : (m.subject ?? "Message")}</span>
                    {student ? (
                      <Link href={`/students/${student.id}`} className="text-primary hover:underline">
                        {student.first_name} {student.last_name}
                      </Link>
                    ) : null}
                    <span className="text-xs text-muted-foreground">
                      {CHANNEL[m.channel] ?? m.channel} · {m.sent_at ? formatInstant(m.sent_at, session.school.timezone) : "Draft"}
                    </span>
                    {inbound ? (
                      m.replied_at ? <StatusBadge tone="success">Replied</StatusBadge> : <StatusBadge tone="warning">Awaiting reply</StatusBadge>
                    ) : (
                      <StatusBadge tone="neutral">{(m.audience as { type?: string })?.type === "school" ? "Whole school" : "Individual"}</StatusBadge>
                    )}
                  </div>
                  <p className="mt-1 text-muted-foreground">{m.body}</p>
                  {canReply ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-primary">Reply</summary>
                      <ActionForm action={replyToMessage} values={{ messageId: m.id }} success="Reply sent" submit="Send reply" className="mt-2 flex gap-2">
                        <Input name="body" required maxLength={2000} aria-label="Your reply" />
                      </ActionForm>
                    </details>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
