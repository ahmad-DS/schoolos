import type { Page } from "@playwright/test";

export async function demoLogin(page: Page, role: "Principal" | "Admin" | "Teacher" | "Parent") {
  await page.goto("/login");
  await page.getByRole("button", { name: `Demo login as ${role}` }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** Press "/" until the global search has focus (the shell may still be hydrating). */
export async function focusSearch(page: Page) {
  const search = page.getByRole("combobox", { name: "Search students, staff, classes" });
  await search.waitFor();
  await page.waitForLoadState("networkidle");
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("/");
    if (await search.evaluate((el) => el === document.activeElement)) return search;
    await page.waitForTimeout(300);
  }
  throw new Error('"/" did not focus the global search');
}
