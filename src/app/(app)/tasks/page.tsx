import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton, ActionForm } from "@/components/forms/action-form";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { StatusBadge } from "@/components/ui/status-badge";
import { createTask, setTaskStatus } from "@/features/tasks/actions";
import { selectClass } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { listAssignees, listTasks, type TaskFilter } from "@/features/tasks/queries";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/domain/dates";
import { can, rolesFor } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Tasks" };

const PRIORITY_TONE = { urgent: "danger", high: "warning", medium: "neutral", low: "neutral" } as const;
const STATUS_TEXT: Record<string, string> = { todo: "To do", in_progress: "In progress", done: "Done", cancelled: "Cancelled" };

export default async function TasksPage(props: PageProps<"/tasks">) {
  const session = await requireRole(...rolesFor("tasks:view"));
  const sp = await props.searchParams;
  const filter: TaskFilter = sp.filter === "overdue" || sp.filter === "done" ? sp.filter : "open";
  const highlight = typeof sp.task === "string" ? sp.task : null;
  const { today, tasks } = await listTasks(session, filter);
  const assignees = can(session.role, "classes:manage") ? await listAssignees(session) : [];
  const suggested = typeof sp.title === "string" ? sp.title.slice(0, 160) : "";

  return (
    <div className="space-y-4">
      <PageHeader title="Tasks" description="Follow-ups for you and your staff." />
      <details className="rounded-lg border bg-card p-4" open={!!suggested}>
        <summary className="cursor-pointer text-sm font-semibold">New task</summary>
        <ActionForm key={suggested} action={createTask} success="Task created" submit="Create task" className="mt-3 space-y-3">
          <label className="block space-y-1 text-sm">
            <span>Title</span>
            <Input name="title" required maxLength={160} defaultValue={suggested} />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Details (optional)</span>
            <Input name="description" maxLength={1000} />
          </label>
          <div className="flex flex-wrap gap-3">
            <label className="space-y-1 text-sm">
              <span className="block">Priority</span>
              <select name="priority" defaultValue="medium" className={selectClass}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="block">Due date</span>
              <input type="date" name="dueOn" min={today} className={selectClass} />
            </label>
            {assignees.length ? (
              <label className="space-y-1 text-sm">
                <span className="block">Assign to</span>
                <select name="assigneeId" defaultValue={session.user.id} className={selectClass}>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        </ActionForm>
      </details>
      <FilterTabs
        base="/tasks"
        active={filter}
        options={[
          { value: "open", label: "Open" },
          { value: "overdue", label: "Overdue" },
          { value: "done", label: "Done" },
        ]}
      />
      {tasks.length === 0 ? (
        <EmptyState icon={ListChecks} title={filter === "overdue" ? "No overdue tasks" : filter === "done" ? "No completed tasks yet" : "No open tasks"} description={filter === "overdue" ? "Everything is on schedule." : "Tasks assigned to you appear here."} />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {tasks.map((t) => {
            const overdue = (t.status === "todo" || t.status === "in_progress") && !!t.due_on && t.due_on < today;
            const assignee = (t.users as { full_name: string } | null)?.full_name;
            return (
              <li key={t.id} className={cn("flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4", highlight === t.id && "bg-accent/50")}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {t.related_entity_type === "student" && t.related_entity_id ? (
                      <Link href={`/students/${t.related_entity_id}`} className="hover:underline">{t.title}</Link>
                    ) : (
                      t.title
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{assignee ? `Assigned to ${assignee}` : "Unassigned"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge tone={PRIORITY_TONE[t.priority]}>{t.priority}</StatusBadge>
                  <StatusBadge tone={t.status === "done" ? "success" : "neutral"}>{STATUS_TEXT[t.status]}</StatusBadge>
                  {t.due_on ? (
                    <span className={cn("text-xs tabular-nums", overdue ? "font-medium text-danger" : "text-muted-foreground")}>
                      {overdue ? "Overdue · " : "Due "}
                      {formatDate(t.due_on)}
                    </span>
                  ) : null}
                  {t.status === "todo" || t.status === "in_progress" ? (
                    <>
                      {t.status === "todo" ? (
                        <ActionButton action={setTaskStatus} input={{ id: t.id, status: "in_progress" }} success="Task started">Start</ActionButton>
                      ) : null}
                      <ActionButton action={setTaskStatus} input={{ id: t.id, status: "done" }} success="Task completed">Done</ActionButton>
                    </>
                  ) : (
                    <ActionButton action={setTaskStatus} input={{ id: t.id, status: "todo" }} success="Task reopened">Reopen</ActionButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
