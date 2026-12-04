import { expect, test } from "@playwright/test";

// Fehlende Icons und Manifest: vorschau.mjs kopiert sie absichtlich nicht.
const ERWARTET = /icons\/|manifest|fonts\.g/i;

test("Einkaufsliste zeigt Beispielartikel und nimmt einen neuen an", async ({ page }) => {
  const fehler = [];
  page.on("console", (m) => m.type() === "error" && !ERWARTET.test(m.text()) && fehler.push(m.text()));
  page.on("pageerror", (e) => fehler.push(e.message));

  await page.goto("/test-results/vorschau-ep/");
  // Die Hülle des Artefakts liefert diese Regel; im Vorschau-Ordner fehlt sie.
  await page.addStyleTag({ content: "[hidden]:not([hidden=until-found i]){display:none!important}" });
  await page.locator("#t-shop").click();
  await expect(page.locator("#v-shop")).toContainText("Paprika");

  const eingabe = page.locator("#v-shop form.add input.an").first();
  await eingabe.fill("Testbrot");
  await eingabe.press("Enter");
  await expect(page.locator("#v-shop")).toContainText("Testbrot");

  expect(fehler).toEqual([]);
});
