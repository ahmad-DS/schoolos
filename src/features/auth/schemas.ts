import { z } from "zod";

import { ROLES } from "@/lib/rbac/roles";

export const loginSchema = z.object({
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});
export type LoginInput = z.input<typeof loginSchema>;

export const demoLoginSchema = z.object({
  role: z.enum(ROLES),
});

/** Only allow same-origin relative redirects after login (prevents open redirects). */
export function safeNextPath(next: string | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/login") || next.includes("\\")) {
    return fallback;
  }
  return next;
}
