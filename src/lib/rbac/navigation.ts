import {
  Activity,
  Bell,
  BookOpen,
  CalendarCheck,
  ChartColumn,
  LayoutDashboard,
  ListChecks,
  MessageSquare,
  Settings,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { can, type Permission } from "./permissions";
import type { Role } from "./roles";

export type NavItem = {
  key: string;
  href: string;
  label: string;
  /** Label override for parents, who see their children rather than all students. */
  parentLabel?: string;
  icon: LucideIcon;
  permission: Permission;
  /** Shown in the mobile bottom bar (max 4 visible per role); the rest go under "More". */
  mobilePrimary?: boolean;
  group: "main" | "manage" | "system";
};

export const NAV_ITEMS: readonly NavItem[] = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard", parentLabel: "Home", icon: LayoutDashboard, permission: "dashboard:view", mobilePrimary: true, group: "main" },
  { key: "students", href: "/students", label: "Students", parentLabel: "My children", icon: UsersRound, permission: "students:view", mobilePrimary: true, group: "main" },
  { key: "attendance", href: "/attendance", label: "Attendance", icon: CalendarCheck, permission: "attendance:view", mobilePrimary: true, group: "main" },
  { key: "communication", href: "/communication", label: "Communication", parentLabel: "Messages", icon: MessageSquare, permission: "communication:view", mobilePrimary: true, group: "main" },
  { key: "tasks", href: "/tasks", label: "Tasks", icon: ListChecks, permission: "tasks:view", group: "main" },
  { key: "reports", href: "/reports", label: "Reports", icon: ChartColumn, permission: "reports:view", group: "main" },
  { key: "staff", href: "/staff", label: "Staff", icon: UserRound, permission: "staff:view", group: "manage" },
  { key: "classes", href: "/classes", label: "Classes", icon: BookOpen, permission: "classes:view", group: "manage" },
  { key: "notifications", href: "/notifications", label: "Notifications", icon: Bell, permission: "notifications:view", group: "system" },
  { key: "activity", href: "/activity", label: "Activity log", icon: Activity, permission: "activity:view", group: "system" },
  { key: "settings", href: "/settings", label: "Settings", icon: Settings, permission: "settings:view", group: "system" },
];

export function navFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => can(role, item.permission)).map((item) =>
    role === "parent" && item.parentLabel ? { ...item, label: item.parentLabel } : item,
  );
}

export function navItem(key: string): NavItem {
  const item = NAV_ITEMS.find((i) => i.key === key);
  if (!item) throw new Error(`Unknown nav item: ${key}`);
  return item;
}
