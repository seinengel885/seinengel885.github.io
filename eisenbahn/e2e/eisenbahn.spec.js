import { expect, test } from "@playwright/test";

/** @param {import("@playwright/test").Page} page @param {string} reihe */
const wagen = (page, reihe) => page.locator(`[data-reihe="${reihe}"] .eb-wagen b`);
/** @param {import("@playwright/test").Page} page @param {string} reihe */
const kupplungen = (page, reihe) => page.locator(`[data-reihe="${reihe}"] button.eb-kupplung`);

/** Tippt auf eine Stelle im Spielfeld (Maße wie in geometrie.js). @param {import("@playwright/test").Page} page */
async function tippe(page, /** @type {number} */ x, /** @type {number} */ y) {
  const r = await page.locator("#eb-feld").boundingBox();
  if (!r) throw new Error("kein Spielfeld");
  await page.mouse.click(r.x + (x / 340) * r.width, r.y + (y / 471.5) * r.height);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/eisenbahn/");
});

test("passt ohne Scrollen auf den Bildschirm, nichts ragt heraus", async ({ page }) => {
  await expect(kupplungen(page, "zug")).toHaveCount(2);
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
  await kupplungen(page, "zug").nth(1).click();
  await expect(wagen(page, "zug")).toHaveText(["Gäste"]);
  await expect(wagen(page, "gleis1")).toHaveCount(0);
  await expect(wagen(page, "gleis0")).toHaveText(["Holz", "Gäste", "Korn"]);
  await kupplungen(page, "gleis0").nth(2).click();
  await expect(wagen(page, "zug")).toHaveText(["Gäste", "Korn"]);
});

test("fährt zum angetippten Ort und behält den Stand nach dem Neuladen", async ({ page }) => {
  await tippe(page, 222, 368);
  await expect(page.locator(".eb-titel")).toHaveText("Dorf", { timeout: 20_000 });
  await page.waitForTimeout(2500);
  await page.reload();
  await expect(page.locator(".eb-titel")).toHaveText("Dorf");
});
