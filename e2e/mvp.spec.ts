import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { config } from "dotenv";

import { demoLogin } from "./helpers";

config({ path: process.env.ENV_FILE ?? ".env.local", quiet: true });

const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const stamp = `e2e-${Date.now()}`;

/** Everything these tests write carries the stamp in its text. */
test.afterAll(async () => {
  for (const [table, column] of [["messages", "body"], ["notifications", "body"], ["tasks", "title"]] as const) {
    const { error } = await db().from(table).delete().like(column, `%${stamp}%`);
    expect(error).toBeNull();
  }
});

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("every office page loads without sideways scrolling", async ({ page }) => {
  await demoLogin(page, "Principal");
  for (const [path, heading] of [
    ["/reports", "Reports"],
    ["/staff", "Staff"],
    ["/settings", "Settings"],
    ["/activity", "Activity log"],
    ["/notifications", "Notifications"],
    ["/tasks", "Tasks"],
    ["/communication", "Communication"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await noOverflow(page);
  }
});

test("reports export CSV, and settings save", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "writes data: run once");
  await demoLogin(page, "Admin");
  await page.goto("/reports?from=2026-11-01&to=2026-11-11");
  await expect(page.getByRole("table")).toBeVisible();
  const attendance = await page.request.get("/reports/export?type=attendance&from=2026-11-01&to=2026-11-11");
  expect(await attendance.text()).toContain("Attendance %");
  const students = await page.request.get("/reports/export?type=students");
  expect((await students.text()).split("\n").length).toBeGreaterThan(400);

  // Save the form unchanged: exercises the write without altering the demo school.
  await page.goto("/settings");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("School details saved")).toBeVisible();
});

test("parent writes, school replies, parent is notified", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop", "writes data: run once");
  await demoLogin(page, "Parent");
  await page.goto("/communication");
  await page.getByText("Message the school").click();
  await page.getByRole("textbox", { name: "Message" }).fill(`Question ${stamp}`);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Message sent")).toBeVisible();

  const context = await browser.newContext();
  const office = await context.newPage();
  await demoLogin(office, "Admin");
  await office.goto("/communication?filter=unanswered");
  const item = office.getByRole("listitem").filter({ hasText: `Question ${stamp}` });
  await item.getByText("Reply", { exact: true }).click();
  await item.getByRole("textbox", { name: "Your reply" }).fill(`Answer ${stamp}`);
  await item.getByRole("button", { name: "Send reply" }).click();
  await expect(office.getByText("Reply sent")).toBeVisible();
  await context.close();

  await page.goto("/notifications");
  await expect(page.getByText(`Answer ${stamp}`)).toBeVisible();
  await page.goto("/communication");
  await expect(page.getByText(`Answer ${stamp}`)).toBeVisible();
});

test("office assigns a task and the teacher completes it", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop", "writes data: run once");
  await demoLogin(page, "Admin");
  await page.goto("/tasks");
  await page.getByText("New task", { exact: true }).click();
  await page.getByLabel("Title").fill(`Call parents ${stamp}`);
  const { data: teacher } = await db().from("users").select("id").eq("email", "teacher@demo.school").single();
  await page.getByLabel("Assign to").selectOption(teacher!.id);
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByText("Task created")).toBeVisible();

  // The assignment notification quotes the title, so cleanup finds it too.
  const context = await browser.newContext();
  const staff = await context.newPage();
  await demoLogin(staff, "Teacher");
  await staff.goto("/tasks");
  const item = staff.getByRole("listitem").filter({ hasText: stamp });
  await item.getByRole("button", { name: "Done" }).click();
  await expect(staff.getByText("Task completed")).toBeVisible();
  await context.close();
});

test("a school-wide message asks for confirmation first", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "run once");
  await demoLogin(page, "Admin");
  await page.goto("/communication");
  await page.getByText("New message to parents").click();
  await page.getByLabel("To").selectOption("school");
  await page.getByRole("textbox", { name: "Message" }).fill(`Never sent ${stamp}`);
  await page.getByRole("button", { name: "Send message" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Message every parent?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  const { count } = await db().from("messages").select("id", { count: "exact", head: true }).eq("body", `Never sent ${stamp}`);
  expect(count).toBe(0);
});
