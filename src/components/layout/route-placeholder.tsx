import { Construction } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireRole } from "@/lib/auth";
import { navFor, navItem } from "@/lib/rbac/navigation";
import { rolesFor } from "@/lib/rbac/permissions";
import type { Role } from "@/lib/rbac/roles";

import { PageHeader } from "./page-header";

type Copy = { description: string; upcoming: string; byRole?: Partial<Record<Role, string>> };

const COPY: Record<string, Copy> = {
  dashboard: {
    description: "What needs your attention today.",
    upcoming: "Today's attendance, at-risk students and pending tasks will appear here.",
    byRole: {
      teacher: "Your sections, today's attendance and follow-ups will appear here.",
      parent: "Your children's attendance and school updates will appear here.",
    },
  },
  students: {
    description: "Student profiles, guardians and documents.",
    upcoming: "Search, filter and open student profiles. Bulk import arrives with this module.",
    byRole: {
      teacher: "Students in your assigned sections will appear here.",
      parent: "Your children's profiles will appear here.",
    },
  },
  attendance: {
    description: "Daily attendance by section.",
    upcoming: "Mark attendance in a few taps, even offline, and spot absence patterns early.",
    byRole: { parent: "Your children's attendance history will appear here." },
  },
  communication: {
    description: "Messages to parents and staff.",
    upcoming: "Send announcements and absence alerts using templates.",
    byRole: { parent: "Messages from the school will appear here." },
  },
  tasks: { description: "Follow-ups and to-dos.", upcoming: "Assign and track follow-ups such as missing documents." },
  reports: { description: "Attendance and records reports.", upcoming: "Exportable reports (CSV / Excel) arrive here." },
  staff: { description: "Teachers and office staff.", upcoming: "Staff directory and section assignments." },
  classes: { description: "Classes, sections and class teachers.", upcoming: "Manage sections and assign class teachers." },
  settings: { description: "School profile and preferences.", upcoming: "School details, academic sessions and templates." },
  notifications: { description: "Your alerts and updates.", upcoming: "Alerts for absences, tasks and messages." },
  activity: { description: "Audit trail of changes.", upcoming: "Who changed what, and when. Logins are already recorded." },
};

/** Phase 1 placeholder for an app route, guarded by the route's permission. */
export async function RoutePlaceholder({ navKey }: { navKey: string }) {
  const item = navItem(navKey);
  const session = await requireRole(...rolesFor(item.permission));
  const label = navFor(session.role).find((i) => i.key === navKey)?.label ?? item.label;
  const copy = COPY[navKey] ?? { description: "", upcoming: "" };

  return (
    <>
      <PageHeader title={label} description={copy.description} />
      <EmptyState
        icon={Construction}
        title={`${label} is coming soon`}
        description={copy.byRole?.[session.role] ?? copy.upcoming}
      >
        <StatusBadge tone="accent" className="mt-4">
          Planned for a later phase
        </StatusBadge>
      </EmptyState>
    </>
  );
}
