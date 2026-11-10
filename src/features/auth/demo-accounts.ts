import type { Role } from "@/lib/rbac/roles";

/** Demo logins created by `pnpm seed`. Emails are fictional (@demo.school). */
export const DEMO_ACCOUNTS: readonly { role: Role; email: string; name: string; blurb: string }[] = [
  { role: "principal", email: "principal@demo.school", name: "Dr. Meera Iyer", blurb: "Whole-school view" },
  { role: "admin", email: "admin@demo.school", name: "Sanjay Verma", blurb: "Office and records" },
  { role: "teacher", email: "teacher@demo.school", name: "Priya Nair", blurb: "Class teacher, 6A" },
  { role: "parent", email: "parent@demo.school", name: "Anil Kumar", blurb: "Parent of Rahul (6A)" },
];

export function demoEmailFor(role: Role): string {
  return DEMO_ACCOUNTS.find((a) => a.role === role)!.email;
}
