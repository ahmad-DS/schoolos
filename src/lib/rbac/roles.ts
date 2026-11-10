import type { Database } from "@/types/database";

export type Role = Database["public"]["Enums"]["app_role"];

export const ROLES = ["principal", "admin", "teacher", "parent"] as const satisfies readonly Role[];

export const ROLE_LABELS: Record<Role, string> = {
  principal: "Principal",
  admin: "Admin",
  teacher: "Teacher",
  parent: "Parent",
};

/** Higher-privilege roles first. Used when a user holds several roles in one school. */
const ROLE_PRIORITY: readonly Role[] = ["principal", "admin", "teacher", "parent"];

export function pickEffectiveRole(roles: readonly Role[]): Role | null {
  return ROLE_PRIORITY.find((r) => roles.includes(r)) ?? null;
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
