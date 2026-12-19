import { Bell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton } from "@/components/forms/action-form";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { markAllRead } from "@/features/notifications/actions";
import { listNotifications } from "@/features/notifications/queries";
import { requireRole } from "@/lib/auth";
import { formatDate, todayInTimeZone } from "@/lib/domain/dates";
import { rolesFor } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const session = await requireRole(...rolesFor("notifications:view"));
  const data = await listNotifications(session);
  const unread = data.filter((n) => !n.read_at).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread` : "You're all caught up."}
        actions={unread ? <ActionButton action={markAllRead} input={{}} success="Marked as read">Mark all as read</ActionButton> : null}
      />
      {data.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" description="Alerts for absences, tasks and messages appear here." />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {data.map((n) => (
            <li key={n.id}>
              <Link href={n.link?.startsWith("/") ? n.link : "/notifications"} className="block px-4 py-3 text-sm hover:bg-muted/50">
                <p className={cn(!n.read_at && "font-semibold")}>{n.title}</p>
                {n.body ? <p className="text-muted-foreground">{n.body}</p> : null}
                <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(todayInTimeZone(session.school.timezone, new Date(n.created_at)))}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
