import {
  Activity,
  Bell,
  BookOpen,
  CalendarCheck,
  House,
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
  /** Per-role label overrides (e.g. parents see "My children"). */
  labels?: Partial<Record<Role, string>>;
  icon: LucideIcon;
  permission: Permission;
  /** Shown in the mobile bottom bar (max 4 per role): true for all roles, or a role list. */
  mobilePrimary?: boolean | readonly Role[];
  group: "main" | "manage" | "system";
};

export const NAV_ITEMS: readonly NavItem[] = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard:view", mobilePrimary: true, group: "main" },
  { key: "portal", href: "/portal", label: "Home", icon: House, permission: "portal:view", mobilePrimary: true, group: "main" },
  { key: "classes-teacher", href: "/classes", label: "My sections", icon: BookOpen, permission: "classes:view", mobilePrimary: ["teacher"], group: "main" },
  { key: "students", href: "/students", label: "Students", labels: { parent: "My children" }, icon: UsersRound, permission: "students:view", mobilePrimary: true, group: "main" },
  { key: "attendance", href: "/attendance", label: "Attendance", icon: CalendarCheck, permission: "attendance:view", mobilePrimary: true, group: "main" },
  { key: "communication", href: "/communication", label: "Communication", labels: { parent: "Messages" }, icon: MessageSquare, permission: "communication:view", mobilePrimary: true, group: "main" },
  { key: "tasks", href: "/tasks", label: "Tasks", icon: ListChecks, permission: "tasks:view", group: "main" },
  { key: "reports", href: "/reports", label: "Reports", icon: ChartColumn, permission: "reports:view", group: "main" },
  { key: "staff", href: "/staff", label: "Staff", icon: UserRound, permission: "staff:view", group: "manage" },
  { key: "classes", href: "/classes", label: "Classes", icon: BookOpen, permission: "classes:manage", group: "manage" },
  { key: "notifications", href: "/notifications", label: "Notifications", icon: Bell, permission: "notifications:view", group: "system" },
  { key: "activity", href: "/activity", label: "Activity log", icon: Activity, permission: "activity:view", group: "system" },
  { key: "settings", href: "/settings", label: "Settings", icon: Settings, permission: "settings:view", group: "system" },
];

/** Teachers get "My sections" in place of the admin "Classes" entry. */
const HIDDEN_FOR: Partial<Record<string, readonly Role[]>> = {
  "classes-teacher": ["principal", "admin"],
};

export type ResolvedNavItem = Omit<NavItem, "mobilePrimary" | "labels"> & { mobilePrimary: boolean };

export function navFor(role: Role): ResolvedNavItem[] {
  return NAV_ITEMS.filter((item) => can(role, item.permission) && !HIDDEN_FOR[item.key]?.includes(role)).map(
    ({ labels, mobilePrimary, ...item }) => ({
      ...item,
      label: labels?.[role] ?? item.label,
      mobilePrimary: Array.isArray(mobilePrimary) ? mobilePrimary.includes(role) : !!mobilePrimary,
    }),
  );
}

export function navItem(key: string): NavItem {
  const item = NAV_ITEMS.find((i) => i.key === key);
  if (!item) throw new Error(`Unknown nav item: ${key}`);
  return item;
}
