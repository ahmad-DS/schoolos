import { z } from "zod";

import { ROLES } from "@/lib/rbac/roles";

export const loginSchema = z.object({
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});
export type LoginInput = z.input<typeof loginSchema>;

/** Shown when a valid login has no active membership in any school. */
export const NO_SCHOOL_MESSAGE = "Your account is not linked to an active school. Please contact your school office.";

const PLACEHOLDER_ORIGIN = "http://placeholder.invalid";

export const demoLoginSchema = z.object({
  role: z.enum(ROLES),
});

/**
 * Only allow same-origin relative redirects after login (prevents open redirects).
 * Parsed with URL, as the browser will: it drops tabs and newlines and resolves
 * dots, so "/\t/evil.com" would otherwise leave the site.
 */
export function safeNextPath(next: string | undefined, fallback = "/dashboard"): string {
  if (!next?.startsWith("/") || !URL.canParse(next, PLACEHOLDER_ORIGIN)) return fallback;
  const { origin, pathname, search, hash } = new URL(next, PLACEHOLDER_ORIGIN);
  if (origin !== PLACEHOLDER_ORIGIN || pathname.startsWith("//") || pathname.startsWith("/login")) return fallback;
  return pathname + search + hash;
}
