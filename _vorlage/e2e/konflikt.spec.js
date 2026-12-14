import { expect, test } from "@playwright/test";
import { fakeDatenbank, verbindeFake } from "../../tools/e2e-supabase.mjs";

/* Zwei Geräte (Browser-Kontexte) gegen einen gemeinsamen Fake-Server. Gerät B ist offline und ändert,
   Gerät A ändert online; danach kommt B zurück. Regeln: Haken-Widerspruch → offen; Löschen siegt nur
   gegen gleichgerichtete Änderungen. */
const SEITE = "/_vorlage/";
const ID = "11111111-1111-4111-8111-111111111111";
const TITEL = "Probe-Konflikt";

/** @param {boolean} erledigt */
const start = (erledigt) =>
  fakeDatenbank({
    vorlage_eintraege: [
      {
        id: ID,
        titel: TITEL,
        erledigt,
        erinnerung_um: null,
        erstellt_am: "2026-11-30T08:00:00Z",
        geaendert_am: "2026-11-30T08:00:00Z",
        geaendert_von: null,
      },
    ],
  });

/**
 * Öffnet zwei Geräte mit geladenem Eintrag; B geht danach offline.
 * @param {import("@playwright/test").Browser} browser
 * @param {ReturnType<typeof fakeDatenbank>} db
 */
async function zweiGeraete(browser, db) {
  /** @type {{ page: import("@playwright/test").Page, netz: Awaited<ReturnType<typeof verbindeFake>> }[]} */
  const geraete = [];
  for (let i = 0; i < 2; i++) {
    const context = await browser.newContext();
    const netz = await verbindeFake(context, db);
    const page = await context.newPage();
    await page.goto(SEITE);
    await expect(zeile(page)).toBeVisible();
    geraete[i] = { page, netz };
  }
  await geraete[1].netz.offline(true);
  return geraete;
}

const zeile = (/** @type {import("@playwright/test").Page} */ page) => page.locator(".b-zeile", { hasText: TITEL });
const haken = (/** @type {import("@playwright/test").Page} */ page) => zeile(page).getByRole("checkbox");

/** @param {import("@playwright/test").Page} page */
async function loeschen(page) {
  await zeile(page).locator(".vl-titel").click();
  await page.locator("[data-loeschen]").click();
  await page.locator("[data-loeschen]").click();
  await expect(zeile(page)).toHaveCount(0);
}

/**
 * Bringt B wieder online und wartet, bis es den Eintrag abgeglichen hat (Abruf der Zeile, danach Ruhe),
 * dann zeigt Neuladen den Serverstand.
 * @param {{ page: import("@playwright/test").Page, netz: { offline: (an: boolean) => Promise<void>, gesehen: string[] } }} b
 */
async function zurueck(b) {
  const vorher = b.netz.gesehen.length;
  await b.netz.offline(false);
  await expect(b.page.locator("#vl-offline")).toBeHidden();
  await expect
    .poll(() => b.netz.gesehen.slice(vorher).some((a) => a.startsWith("GET") && a.includes(`id=eq.${ID}`)))
    .toBe(true);
  let stand = -1;
  const ruhig = () => {
    const gleich = stand === b.netz.gesehen.length;
    stand = b.netz.gesehen.length;
    return gleich;
  };
  await expect.poll(ruhig, { intervals: [400] }).toBe(true);
  await b.page.reload();
}

test("haken widerspruch: abgehakt gegen abgehakt und wieder offen → offen", async ({ browser }) => {
  const db = start(false);
  const [a, b] = await zweiGeraete(browser, db);
  await haken(b.page).click();
  await expect(haken(b.page)).toBeChecked();
  await haken(a.page).click();
  await expect.poll(() => db.tabelle("vorlage_eintraege")[0].erledigt).toBe(true);
  await haken(a.page).click();
  await expect.poll(() => db.tabelle("vorlage_eintraege")[0].erledigt).toBe(false);
  await zurueck(b);
  await expect(haken(b.page)).not.toBeChecked();
  expect(db.tabelle("vorlage_eintraege")[0].erledigt).toBe(false);
  expect(b.netz.gesehen.some((x) => x.startsWith("PATCH"))).toBe(false);
});

test("abgehakt gegen abgehakt und gelöscht → gelöscht", async ({ browser }) => {
  const db = start(false);
  const [a, b] = await zweiGeraete(browser, db);
  await haken(b.page).click();
  await haken(a.page).click();
  await expect.poll(() => db.tabelle("vorlage_eintraege")[0]?.erledigt).toBe(true);
  await loeschen(a.page);
  await expect.poll(() => db.tabelle("vorlage_eintraege").length).toBe(0);
  await zurueck(b);
  await expect(zeile(b.page)).toHaveCount(0);
  expect(db.tabelle("vorlage_eintraege")).toHaveLength(0);
});

test("haken entfernt gegen gelöscht → Eintrag bleibt", async ({ browser }) => {
  const db = start(true);
  const [a, b] = await zweiGeraete(browser, db);
  await haken(b.page).click();
  await expect(haken(b.page)).not.toBeChecked();
  await loeschen(a.page);
  await expect.poll(() => db.tabelle("vorlage_eintraege").length).toBe(0);
  await zurueck(b);
  await expect(haken(b.page)).not.toBeChecked();
  expect(db.tabelle("vorlage_eintraege")).toHaveLength(1);
});
