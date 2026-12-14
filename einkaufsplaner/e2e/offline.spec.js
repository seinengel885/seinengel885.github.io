import { expect, test } from "@playwright/test";
import { fakeDatenbank, verbindeFake } from "../../tools/e2e-supabase.mjs";
import { DEMO_DATEN } from "../daten/demo.js";

/* Echte Seite (kein Demo-Modus) gegen den Fake-Server: einmal mit Netz laden, offline neu starten,
   offline einen Eintrag anlegen; mit Netz landet er auf dem Server. */
test("startet offline, nimmt einen Eintrag an und überträgt ihn mit Netz", async ({ page, context }) => {
  const db = fakeDatenbank(DEMO_DATEN);
  const netz = await verbindeFake(context, db);
  const liste = page.locator("#v-shop");
  const oeffnen = async () => {
    await page.addStyleTag({ content: "[hidden]:not([hidden=until-found i]){display:none!important}" });
    await page.locator("#t-shop").click();
    await expect(liste).toContainText("Paprika");
  };

  await page.goto("/einkaufsplaner/");
  await oeffnen();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const eigene = [location.href, ...performance.getEntriesByType("resource").map((e) => e.name)].filter(
          (u) => new URL(u).origin === location.origin,
        );
        return (await Promise.all(eigene.map((u) => caches.match(u)))).every(Boolean);
      }),
    )
    .toBe(true);

  await netz.offline(true);
  await page.reload();
  await oeffnen();
  const eingabe = page.locator("#v-shop form.add input.an").first();
  await eingabe.fill("Testbrot");
  await eingabe.press("Enter");
  await expect(liste).toContainText("Testbrot");
  expect(db.tabelle("ek_eintraege").some((z) => z.name === "Testbrot")).toBe(false);
  const anzeige = page.locator("#ek-offline");
  await expect(anzeige).toBeVisible();
  await expect(anzeige).toContainText("1");

  await netz.offline(false);
  await expect.poll(() => db.tabelle("ek_eintraege").some((z) => z.name === "Testbrot")).toBe(true);
  await expect(anzeige).toBeHidden();
});
