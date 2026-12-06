import { expect, test } from "@playwright/test";

const SEITE = "/_vorlage/?demo";
const zeile = (/** @type {import("@playwright/test").Page} */ page, /** @type {string} */ titel) =>
  page.locator(".b-zeile", { hasText: titel });

test.beforeEach(async ({ page }) => {
  await page.goto(SEITE);
  await expect(page.locator("#vl-liste .b-zeile").first()).toBeVisible();
});

test("neuer Eintrag erscheint in der Liste", async ({ page }) => {
  await page.locator("#vl-neu").click();
  await page.getByLabel("Titel").fill("Probe-Neu");
  await page.locator("[data-speichern]").click();
  await expect(zeile(page, "Probe-Neu")).toBeVisible();
});

test("Abhaken markiert den Eintrag als erledigt", async ({ page }) => {
  const z = zeile(page, "Probe-Eintrag ohne Zeit");
  await z.getByRole("checkbox").click();
  await expect(zeile(page, "Probe-Eintrag ohne Zeit")).toHaveClass(/vl-erledigt/);
});

test("Bearbeiten ändert den Titel", async ({ page }) => {
  await zeile(page, "Probe-Eintrag ohne Zeit").locator(".vl-titel").click();
  await page.getByLabel("Titel").fill("Probe-Geändert");
  await page.locator("[data-speichern]").click();
  await expect(zeile(page, "Probe-Geändert")).toBeVisible();
  await expect(zeile(page, "Probe-Eintrag ohne Zeit")).toHaveCount(0);
});

test("Löschen braucht eine Bestätigung", async ({ page }) => {
  await zeile(page, "Probe-Eintrag erledigt").locator(".vl-titel").click();
  await page.locator("[data-loeschen]").click();
  await expect(page.locator("[data-loeschen]")).toHaveText("Endgültig löschen?");
  await page.locator("[data-loeschen]").click();
  await expect(zeile(page, "Probe-Eintrag erledigt")).toHaveCount(0);
});

test("Leerer Titel zeigt eine Meldung und lässt das Sheet offen", async ({ page }) => {
  await page.locator("#vl-neu").click();
  await page.locator("[data-speichern]").click();
  await expect(page.getByRole("alert")).toContainText("Titel");
  await expect(page.getByLabel("Titel")).toBeVisible();
});

test("Eingabefeld hat 16 px (kein Auto-Zoom auf dem iPhone)", async ({ page }) => {
  await page.locator("#vl-neu").click();
  const px = await page.getByLabel("Titel").evaluate((e) => getComputedStyle(e).fontSize);
  expect(px).toBe("16px");
  // Grenze: Wie das Sheet über der echten iOS-Tastatur liegt, zeigt dieser Test nicht (nur auf dem Gerät prüfbar).
});

test("Startseite verlinkt die Vorlage", async ({ page }) => {
  await page.goto("/");
  // Die Startseite zeigt ihre Kacheln erst nach der Anmeldung: Link nur prüfen, nicht Sichtbarkeit.
  await expect(page.locator('a[href="_vorlage/"]')).toHaveCount(1);
});

test("theme-color gibt es für hellen und dunklen Modus", async ({ page }) => {
  const metas = await page
    .locator('meta[name="theme-color"]')
    .evaluateAll((l) => l.map((m) => m.getAttribute("media")));
  expect(metas.sort()).toEqual(["(prefers-color-scheme: dark)", "(prefers-color-scheme: light)"]);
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

test("Erinnerungsfeld so breit und hoch wie das Titelfeld", async ({ page }) => {
  await page.locator("#vl-neu").click();
  const titel = await page.getByLabel("Titel").boundingBox();
  const zeit = page.getByLabel("Erinnerung");
  // iOS-WebKit braucht appearance:none, sonst zu niedrig und zu breit (Chromium zeigt das nicht).
  await expect(zeit).toHaveCSS("appearance", "none");
  const box = await zeit.boundingBox();
  expect(box?.width).toBeCloseTo(titel?.width ?? 0, 0);
  expect(box?.height).toBeGreaterThanOrEqual(titel?.height ?? 0);
});
