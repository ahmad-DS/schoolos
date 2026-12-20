import { z } from "zod";

export const PAGE_SIZE = 25;

const optionalUuid = z.uuid().optional().catch(undefined);

/** Directory filters, parsed from the URL. Unknown values are dropped, never trusted. */
export const directoryFiltersSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  class: optionalUuid,
  section: optionalUuid,
  gender: z.enum(["male", "female", "other"]).optional().catch(undefined),
  /** Attendance status today / overall. */
  attendance: z.enum(["absent-today", "at-risk"]).optional().catch(undefined),
  /** Dashboard deep links. */
  risk: z.enum(["consecutive", "low"]).optional().catch(undefined),
  profile: z.enum(["complete", "incomplete", "missing-docs"]).optional().catch(undefined),
  sort: z.enum(["name", "-name", "attendance", "-attendance"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).optional().catch(undefined),
});
export type DirectoryFilters = z.infer<typeof directoryFiltersSchema>;

export function parseDirectoryFilters(params: Record<string, string | string[] | undefined>): DirectoryFilters {
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return directoryFiltersSchema.parse(flat);
}

/** Serialise filters back to a query string (empty values dropped). */
export function filtersToQuery(filters: DirectoryFilters, patch: Partial<DirectoryFilters> = {}): string {
  const merged = { ...filters, ...patch };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v === undefined || v === "" || (k === "page" && v === 1)) continue;
    qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

// ---------------------------------------------------------------------------
// Student edits (Admin / Principal). school_id is never accepted from the client.
// ---------------------------------------------------------------------------
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const indianMobile = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s\-().]/g, ""))
  .refine((v) => v === "" || /^(\+?91|0)?[6-9]\d{9}$/.test(v), "Enter a 10-digit Indian mobile number.")
  .transform((v) => (v === "" ? null : `+91 ${v.slice(-10)}`))
  .nullable()
  .optional();

export const studentUpdateSchema = z.object({
  id: z.uuid("Invalid student."),
  first_name: z.string().trim().min(1, "First name is required.").max(80),
  last_name: z.string().trim().max(80),
  // The "Not set" option submits "".
  gender: z.enum(["male", "female", "other"]).nullable().or(z.literal("").transform(() => null)),
  date_of_birth: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use the date picker (YYYY-MM-DD).")
    .transform((v) => (v === "" ? null : v))
    .nullable(),
  roll_no: z
    .union([z.number(), z.string()])
    .transform((v) => (v === "" || v === null ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v > 0 && v < 1000), "Roll number must be 1–999.")
    .nullable(),
  blood_group: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]).nullable().or(z.literal("").transform(() => null)),
  address: optionalText(300),
  city: optionalText(80),
  emergency_contact_name: optionalText(120),
  emergency_contact_phone: indianMobile,
  emergency_contact_relation: optionalText(40),
  notes: optionalText(1000),
});
export type StudentUpdateInput = z.input<typeof studentUpdateSchema>;
