import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { requireRole } from "@/lib/auth";
import { rolesFor } from "@/lib/rbac/permissions";

const HEADERS = ["Admission No", "Name", "Roll No", "Class", "Section", "Gender", "DOB", "Father Name", "Father Phone", "Mother Name", "Mother Phone", "Address", "City"];
const EXAMPLES = [
  ["ADM-0001", "Aarav Sharma", "1", "Class 6", "A", "M", "14/08/2014", "Rakesh Sharma", "98765 43210", "Pooja Sharma", "", "12 MG Road", "Pune"],
  ["ADM-0002", "Diya Patel", "2", "LKG", "B", "F", "03/02/2022", "Nilesh Patel", "+91 91234 56789", "Kavita Patel", "9812345678", "4 Lake View", "Pune"],
];

/** CSV template or the 500-row demo sample. Admin only. */
export async function GET(request: Request) {
  await requireRole(...rolesFor("students:import"));
  const sample = new URL(request.url).searchParams.get("variant") === "sample";
  const body = sample
    ? await readFile(join(process.cwd(), "supabase/seed/sample-student-import.csv"), "utf8")
    : [HEADERS, ...EXAMPLES].map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";
  return new Response("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${sample ? "sample-student-import.csv" : "student-import-template.csv"}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
