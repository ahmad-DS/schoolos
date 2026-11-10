import { expect, test } from "@playwright/test";

import { demoLogin, focusSearch } from "./helpers";

test("principal finds Rahul Kumar with / and sees risk and missing documents", async ({ page }) => {
  await demoLogin(page, "Principal");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /good (morning|afternoon|evening)/i })).toBeVisible();

  // "/" focuses the global search, type the name, Enter opens the first result.
  const search = await focusSearch(page);
  await expect(search).toBeFocused();
  await page.keyboard.type("Rahul Kumar");
  await expect(page.getByRole("option", { name: /Rahul Kumar/ }).first()).toBeVisible();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/students\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Rahul Kumar" })).toBeVisible();

  const risk = page.locator("section", { has: page.getByRole("heading", { name: "Attendance risk" }) });
  await expect(risk.getByText(/Absent \d+ days in a row/)).toBeVisible();
  await expect(risk.getByText(/At risk|Critical/).first()).toBeVisible();

  const docs = page.locator("section", { has: page.getByRole("heading", { name: "Documents" }) });
  await expect(docs.getByText(/\d+ missing documents?/)).toBeVisible();

  const completeness = page.locator("section", { has: page.getByRole("heading", { name: "Profile completeness" }) });
  await expect(completeness.getByText("Emergency contact")).toBeVisible();
});

test("teacher search and directory stay inside their sections", async ({ page }) => {
  await demoLogin(page, "Teacher");
  await expect(page).toHaveURL(/\/classes$/);

  const search = await focusSearch(page);
  await page.keyboard.type("Class 6A");
  await expect(page.getByRole("option", { name: /Class 6A/ })).toBeVisible();
  await search.fill("Class 1A");
  await expect(page.getByText(/No matches for/)).toBeVisible();

  await page.goto("/students");
  await expect(page.getByText(/students? in your sections/)).toBeVisible();
});
