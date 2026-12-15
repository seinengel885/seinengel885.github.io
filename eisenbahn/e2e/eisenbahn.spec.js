import { expect, test } from "@playwright/test";
import { neuesSpiel } from "../logik.js";
import { haltAm, ORTE } from "../welt.js";

/** @param {import("@playwright/test").Page} page @param {string} reihe */
const wagen = (page, reihe) => page.locator(`[data-reihe="${reihe}"] .eb-wagen b`);
/** @param {import("@playwright/test").Page} page @param {string} reihe */
const kupplungen = (page, reihe) => page.locator(`[data-reihe="${reihe}"] button.eb-kupplung`);

test.beforeEach(async ({ page }) => {
  await page.goto("/eisenbahn/");
});

test("passt ohne Scrollen auf den Bildschirm, nichts ragt heraus", async ({ page }) => {
  // Schere nur dort, wo abgekuppelt werden kann: Das Startgleis hat zwei Plätze, beide sind belegt.
  await expect(kupplungen(page, "zug")).toHaveCount(0);
  const masse = await page.evaluate(() => {
    const breite = document.documentElement.clientWidth;
    const reihen = [...document.querySelectorAll(".eb-reihe")];
    return {
      scrollt: document.documentElement.scrollHeight - innerHeight,
      ueberstand: Math.max(
        ...reihen.flatMap((r) => [...r.children].map((k) => k.getBoundingClientRect().right - breite)),
      ),
      abgeschnitten: reihen.filter((r) => r.scrollWidth > r.clientWidth).length,
    };
  });
  expect(masse.scrollt).toBeLessThanOrEqual(0);
  expect(masse.ueberstand).toBeLessThanOrEqual(0);
  expect(masse.abgeschnitten).toBe(0);
});

test("kuppelt ab und wieder an", async ({ page }) => {
  // Ein dritter Platz am Startgleis, damit ein Wagen abgekuppelt werden kann.
  const z = neuesSpiel();
  z.flaute = true;
  z.mehr = { "rangier:0": 2 };
  await page.addInitScript((stand) => {
    if (sessionStorage.getItem("gesetzt")) return;
    sessionStorage.setItem("gesetzt", "1");
    localStorage.setItem("kleinbahn-v1", stand);
  }, JSON.stringify(z));
  await page.reload();
  await kupplungen(page, "zug").first().click();
  await expect(wagen(page, "zug")).toHaveText(["Gäste"]);
  await expect(wagen(page, "gleis1")).toHaveCount(0);
  // Der Prellbock ist rechts: Das Gleis füllt sich von rechts nach links.
  await expect(wagen(page, "gleis0")).toHaveText(["Korn", "Gäste", "Holz"]);
  const holz = await wagen(page, "gleis0").last().boundingBox();
  const reihe = await page.locator('[data-reihe="gleis0"]').boundingBox();
  expect((reihe?.x ?? 0) + (reihe?.width ?? 0) - (holz?.x ?? 0)).toBeLessThan(135);
  await kupplungen(page, "gleis0").first().click();
  await expect(wagen(page, "zug")).toHaveText(["Gäste", "Korn"]);
});

test("zeigt nur die Gleise, die hinter dem Zug abzweigen, und danach das Bauen", async ({ page }) => {
  // Am Start gibt es nur ein Gleis; danach kommt die Zeile zum Bauen mit dem nächsten Gleis (G2, 0 von 6).
  await expect(page.locator('[data-reihe="gleis1"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Gleis 2,/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Gleis 1,/ }).click();
  await expect(page.locator('[data-reihe="bau"]')).toBeVisible();
  await expect(page.getByRole("button", { name: /^Gleis 2, noch nicht gebaut/ })).toContainText("G2");
  await page.getByRole("button", { name: /^Gleis 2, noch nicht gebaut/ }).click();
  await expect(page.locator('[data-reihe="gleis0"]')).toBeVisible();
});

test("baut ein Gleis in der Richtung des Zuges und behält es nach dem Neuladen", async ({ page }) => {
  const z = neuesSpiel();
  z.flaute = true;
  z.warten = [];
  z.geld = 1000;
  // Nur beim ersten Neuladen setzen: Danach zählt, was das Spiel selbst gespeichert hat.
  await page.addInitScript((stand) => {
    if (sessionStorage.getItem("gesetzt")) return;
    sessionStorage.setItem("gesetzt", "1");
    localStorage.setItem("kleinbahn-v1", stand);
  }, JSON.stringify(z));
  await page.reload();
  await page.getByRole("button", { name: /^Gleis 1,/ }).click();
  await page.getByRole("button", { name: /^Gleis für Fahrt nach \w+ bauen für 300 Euro/ }).click();
  await expect(page.locator("#eb-geld")).toHaveText("700 €");
  // Ein neues Gleis fasst einen Wagen; ein zweiter Platz kostet 100 €.
  await expect(page.getByRole("button", { name: /^Gleis 2, 1 von 6/ })).toBeVisible();
  await page.getByRole("button", { name: /^Stellplatz dazukaufen für 100 Euro/ }).click();
  await expect(page.locator("#eb-geld")).toHaveText("600 €");
  await kupplungen(page, "zug").first().click();
  await expect(page.locator('[data-reihe="gleis1"] .eb-wagen b')).toHaveText(["Gäste", "Korn"]);
  await page.waitForTimeout(2500);
  await page.reload();
  await page.getByRole("button", { name: /^Gleis 1,/ }).click();
  await expect(page.locator('[data-reihe="gleis1"] .eb-wagen b')).toHaveText(["Gäste", "Korn"]);
});

test("fährt mit dem Hebel zum nächsten Ort und behält den Stand nach dem Neuladen", async ({ page }) => {
  const hebel = page.getByRole("switch", { name: "Fahrhebel" });
  await hebel.click();
  await expect(page.locator(".eb-titel")).toHaveText("Unterwegs");
  await hebel.click();
  await expect(page.locator(".eb-titel")).toHaveText("Forst", { timeout: 20_000 });
  await page.waitForTimeout(2500);
  await page.reload();
  await expect(page.locator(".eb-titel")).toHaveText("Forst");
});

test("schaltet einen Richtungspfeil ein und wieder aus", async ({ page }) => {
  const rechts = page.getByRole("button", { name: "Am nächsten Abzweig rechts" });
  await rechts.click();
  await expect(rechts).toHaveAttribute("aria-pressed", "true");
  await rechts.click();
  await expect(rechts).toHaveAttribute("aria-pressed", "false");
});

test("nimmt einen Tipp an, während ein Wagen lädt", async ({ page }) => {
  const z = neuesSpiel();
  z.flaute = true;
  // Die Stadt hat zu Beginn kein Abstellgleis: eines mit zwei Plätzen dazu.
  z.gebaut = { stadt: ["+"] };
  z.gleise["stadt:0"] = [];
  z.mehr = { ...z.mehr, "stadt:0": 1 };
  z.zug.ort = "stadt";
  z.zug.spur = ["NW+"];
  z.zug.w = haltAm(ORTE[0], "+");
  z.wagen[z.zug.wagen[1]].typ = "H";
  z.warten = [{ von: "stadt", nach: "dorf", ware: "H" }];
  await page.addInitScript((stand) => localStorage.setItem("kleinbahn-v1", stand), JSON.stringify(z));
  await page.reload();
  await expect(page.locator('[data-reihe="zug"] .eb-wagen small').nth(1)).toHaveText("Dorf");
  // Der Balken steht nur, solange der Wagen lädt.
  await expect(page.locator('[data-reihe="zug"] .eb-wagen--aktiv')).toHaveCount(1);
  // Langer Druck: Der Ladestand springt währenddessen weiter.
  await kupplungen(page, "zug").nth(1).click({ delay: 1600 });
  await expect(wagen(page, "zug")).toHaveText(["Gäste"]);
});

test("setzt das Spiel nach Rückfrage zurück", async ({ page }) => {
  await page.getByRole("button", { name: "Neu beginnen" }).click();
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const z = neuesSpiel();
  z.geld = 777;
  await page.addInitScript((stand) => localStorage.setItem("kleinbahn-v1", stand), JSON.stringify(z));
  await page.reload();
  await expect(page.locator("#eb-geld")).toHaveText("777 €");
  await page.getByRole("button", { name: "Neu beginnen" }).click();
  await page.getByRole("button", { name: "Alles löschen und neu beginnen" }).click();
  await expect(page.locator("#eb-geld")).toHaveText("0 €");
});
