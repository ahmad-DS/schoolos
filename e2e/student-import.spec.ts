import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { expect, test } from "@playwright/test";

import { demoLogin } from "./helpers";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });
const SAMPLE = join(__dirname, "../supabase/seed/sample-student-import.csv");

/** Remove anything this test imported so it can run repeatedly. */
async function cleanup() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data: imported } = await db.from("students").select("id").like("admission_no", "IMP%");
  const ids = (imported ?? []).map((s) => s.id);
  // Query and delete in chunks: hundreds of ids don't fit in one request URL.
  const chunks = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / 100) }, (_, i) => list.slice(i * 100, i * 100 + 100));
  const parentIds: string[] = [];
  for (const chunk of chunks(ids)) {
    const { data: links, error } = await db.from("student_parents").select("parent_id").in("student_id", chunk);
    expect(error).toBeNull();
    parentIds.push(...(links ?? []).map((l) => l.parent_id));
  }
  for (const chunk of chunks(ids)) expect((await db.from("students").delete().in("id", chunk)).error).toBeNull();
  for (const chunk of chunks([...new Set(parentIds)])) expect((await db.from("parents").delete().in("id", chunk)).error).toBeNull();
  await db.from("student_imports").delete().like("file_name", "sample-student-import%");
}

test.describe.configure({ mode: "serial" });
test.beforeAll(cleanup);
test.afterAll(cleanup);

test("admin imports the 500-row sample: exact error summary, only valid rows written", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "Writes data; run once.");
  await demoLogin(page, "Admin");
  await page.goto("/students/import");

  await page.locator("#import-file").setInputFiles(SAMPLE);
  await expect(page.getByRole("heading", { name: "Map columns" })).toBeVisible();
  await expect(page.getByLabel("Import Admission No as")).toHaveValue("admission_no");
  await page.getByRole("button", { name: "Preview" }).click();
  await page.getByRole("button", { name: "Check 500 rows" }).click();

  const summary = page.getByRole("region", { name: "Import summary" });
  await expect(summary.getByText("Total rows").locator("..")).toContainText("500");
  await expect(summary.getByText("Ready to import").locator("..")).toContainText("472");
  await expect(summary.getByText("Rows with errors").locator("..")).toContainText("28");
  for (const [label, n] of [["Missing admission number", 12], ["Duplicate admission number", 8], ["Invalid phone number", 5], ["Missing class", 3]] as const) {
    await expect(page.locator("li", { hasText: label }).first()).toContainText(String(n));
  }

  // Import is blocked until every bad row is fixed or skipped.
  await expect(page.getByRole("button", { name: "Import 472 students" })).toBeDisabled();
  await page.getByRole("button", { name: "Skip all 28 remaining" }).click();
  await page.getByRole("button", { name: "Import 472 students" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Import" }).click();
  await expect(page.getByRole("heading", { name: "Imported 472 students" })).toBeVisible({ timeout: 60_000 });

  await page.goto("/students?q=IMP");
  await expect(page.getByText(/^472 students/)).toBeVisible();
});
