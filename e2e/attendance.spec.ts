import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { config } from "dotenv";

import { demoLogin } from "./helpers";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });

const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/** Remove today's register and alerts for a section that had no register before the test. */
async function cleanUp(sectionId: string) {
  const { data: students } = await db().from("students").select("id").eq("section_id", sectionId);
  const alerts = await db()
    .from("messages")
    .delete()
    .in("student_id", (students ?? []).map((s) => s.id))
    .contains("audience", { alertDate: today() });
  expect(alerts.error).toBeNull();
  const { data: parent } = await db().from("users").select("id").eq("email", "parent@demo.school").single();
  const notices = await db()
    .from("notifications")
    .delete()
    .eq("user_id", parent!.id)
    .like("type", "attendance.%")
    .gte("created_at", `${today()}T00:00:00+05:30`);
  expect(notices.error).toBeNull();
  // Records cascade.
  const register = await db().from("attendance").delete().eq("section_id", sectionId).eq("date", today());
  expect(register.error).toBeNull();
}

test("teacher submits and corrects today's register", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "writes data: run once");

  await demoLogin(page, "Teacher");
  await page.goto("/attendance");
  const pending = page.getByRole("link", { name: /Not submitted/ }).first();
  await page.getByRole("heading", { name: "Attendance" }).waitFor();
  test.skip((await pending.count()) === 0, "every register is already submitted today: run `pnpm seed`");
  await pending.click();
  await page.waitForURL(/\/attendance\/[0-9a-f-]{36}/);
  const sectionId = new URL(page.url()).pathname.split("/").pop()!;

  try {
    const submit = page.getByRole("button", { name: "Submit attendance" });
    await submit.waitFor();
    await page.waitForLoadState("networkidle");
    const first = page.getByRole("radiogroup").first();
    await first.getByText("Absent", { exact: true }).click();
    await expect(page.getByText(/· 1 absent ·/)).toBeVisible();
    await submit.click();

    const save = page.getByRole("button", { name: "Save changes" });
    await expect(save).toBeDisabled();
    await expect(first.getByRole("radio", { name: "Absent" })).toBeChecked();

    await first.getByText("Late", { exact: true }).click();
    await save.click();
    await expect(save).toBeDisabled();
    await page.reload();
    await expect(page.getByRole("radiogroup").first().getByRole("radio", { name: "Late" })).toBeChecked();

    // One alert for the absence, one correction when it became "late".
    const { data: alerts } = await db()
      .from("messages")
      .select("audience, students!messages_student_fk!inner(section_id)")
      .eq("students.section_id", sectionId)
      .contains("audience", { alertDate: today() });
    expect(alerts!.map((a) => (a.audience as { kind: string }).kind).sort()).toEqual(["absent", "correction"]);
  } finally {
    await cleanUp(sectionId);
  }
});

test("parent sees an alert when their child is marked absent", async ({ page, browser }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "writes data: run once");

  const { data: parent } = await db().from("parents").select("id").eq("email", "parent@demo.school").single();
  const { data: link } = await db()
    .from("student_parents")
    .select("students(first_name, last_name, section_id)")
    .eq("parent_id", parent!.id)
    .limit(1)
    .single();
  const child = link!.students as unknown as { first_name: string; last_name: string | null; section_id: string };
  const name = `${child.first_name} ${child.last_name ?? ""}`.trim();
  const { count } = await db()
    .from("attendance")
    .select("id", { count: "exact", head: true })
    .eq("section_id", child.section_id)
    .eq("date", today());
  test.skip(count !== 0, "the child's register already exists today: run `pnpm seed`");

  try {
    await demoLogin(page, "Admin");
    await page.goto(`/attendance/${child.section_id}`);
    const submit = page.getByRole("button", { name: "Submit attendance" });
    await submit.waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByRole("radiogroup", { name: new RegExp(name) }).getByText("Absent", { exact: true }).click();
    await submit.click();
    await expect(page.getByText("Parents of 1 student alerted.")).toBeVisible();

    const other = await browser.newContext();
    const portal = await other.newPage();
    await demoLogin(portal, "Parent");
    await expect(portal.getByRole("heading", { name: "Absence alerts, last 7 days" })).toBeVisible();
    await expect(portal.getByText(new RegExp(`${name} was marked absent`))).toBeVisible();
    await other.close();
  } finally {
    await cleanUp(child.section_id);
  }
});
