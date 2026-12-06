import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/_vorlage/?demo");
  await expect(page.locator("#vl-liste .b-zeile").first()).toBeVisible();
});

test("Push-Knopf ist sichtbar und Test-Mitteilung zeigt einen Hinweis", async ({ page }) => {
  await expect(page.locator("#vl-push")).toBeVisible();
  await page.locator("#vl-test").click();
  await expect(page.getByRole("status")).toContainText("Test-Mitteilung");
});

test("Demo: Push-Knopf tut nichts Echtes und wirft keinen Fehler", async ({ page }) => {
  /** @type {string[]} */
  const fehler = [];
  page.on("pageerror", (e) => fehler.push(e.message));
  await page.locator("#vl-push").click();
  await expect(page.getByRole("status")).toContainText("Demo");
  expect(fehler).toEqual([]);
});
