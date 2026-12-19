import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { config } from "dotenv";

import { demoLogin } from "./helpers";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });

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
  } finally {
    // Remove only today's register for the section this test found unsubmitted (records cascade).
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    const { error } = await admin.from("attendance").delete().eq("section_id", sectionId).eq("date", today);
    expect(error).toBeNull();
  }
});
