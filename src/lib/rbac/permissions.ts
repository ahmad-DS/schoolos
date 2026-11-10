import type { Role } from "./roles";

/**
 * Single source of truth for what each role may do in the app layer.
 * RLS enforces the same rules in the database; this map drives navigation,
 * route guards and server-action guards. Keep the two in sync.
 */
export const PERMISSIONS = {
  "dashboard:view": ["principal", "admin", "teacher", "parent"],
  "students:view": ["principal", "admin", "teacher", "parent"],
  "students:manage": ["principal", "admin"],
  "attendance:view": ["principal", "admin", "teacher", "parent"],
  "attendance:mark": ["principal", "admin", "teacher"],
  "communication:view": ["principal", "admin", "teacher", "parent"],
  "communication:send": ["principal", "admin", "teacher"],
  "tasks:view": ["principal", "admin", "teacher"],
  "reports:view": ["principal", "admin"],
  "staff:view": ["principal", "admin"],
  "classes:view": ["principal", "admin"],
  "settings:view": ["principal", "admin"],
  "notifications:view": ["principal", "admin", "teacher", "parent"],
  "activity:view": ["principal", "admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function rolesFor(permission: Permission): readonly Role[] {
  return PERMISSIONS[permission];
}

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && (PERMISSIONS[permission] as readonly Role[]).includes(role);
}
