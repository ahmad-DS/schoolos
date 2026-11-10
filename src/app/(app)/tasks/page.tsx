import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { StatusBadge } from "@/components/ui/status-badge";
import { listTasks, type TaskFilter } from "@/features/tasks/queries";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/domain/dates";
import { rolesFor } from "@/lib/rbac/permissions";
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

  return (
    <div className="space-y-4">
      <PageHeader title="Tasks" description="Read-only in this prototype. Creating and updating tasks arrives in Phase 5." />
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
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
