import { expect, test } from "@playwright/test";

// Modulpfade als Variablen: tsc löst absolute Browser-Pfade nicht auf.
const MODUL = { sheet: "/shared/js/sheet.js", toast: "/shared/js/toast.js" };

test("Toast liegt über einem offenen Sheet", async ({ page }) => {
  await page.goto("/shared/css/muster.html");
  await page.evaluate(async (MODUL) => {
    const { oeffneSheet } = await import(MODUL.sheet);
    const { toast } = await import(MODUL.toast);
    const p = document.createElement("p");
    p.textContent = "Probe-Inhalt";
    oeffneSheet(p, { titel: "Probe" });
    toast("Probe-Hinweis", 60000);
  }, MODUL);
  // Das Sheet macht den Rest der Seite inert (kein Treffer per elementFromPoint): Farbe am Bildschirm prüfen.
  const stelle = await page.evaluate(() => {
    const r = /** @type {HTMLElement} */ (document.querySelector("[popover].b-toast")).getBoundingClientRect();
    const s = document.createElement("span");
    s.style.color = "var(--tinte)";
    document.body.append(s);
    const farbe = getComputedStyle(s).color;
    s.remove();
    return { x: r.x + 8, y: r.y + r.height / 2, farbe };
  });
  const bild = (await page.screenshot({ clip: { x: stelle.x, y: stelle.y, width: 1, height: 1 } })).toString("base64");
  const pixel = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
    g.drawImage(img, 0, 0);
    const [r, gr, bl] = g.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${gr}, ${bl})`;
  }, bild);
  expect(pixel).toBe(stelle.farbe);
});

test("Sheet steigt um die Tastaturhöhe (--kb)", async ({ page }) => {
  await page.goto("/shared/css/muster.html");
  await page.evaluate(async (MODUL) => {
    const { oeffneSheet } = await import(MODUL.sheet);
    oeffneSheet(document.createElement("p"), { titel: "Probe" });
    /** @type {HTMLElement} */ (document.querySelector(".b-sheet")).style.setProperty("--kb", "300px");
  }, MODUL);
  const unten = await page.evaluate(
    () => innerHeight - /** @type {Element} */ (document.querySelector(".b-sheet")).getBoundingClientRect().bottom,
  );
  expect(unten).toBe(300);
});

test("Vollfläche ist deckend und füllt den sichtbaren Bereich", async ({ page }) => {
  await page.goto("/shared/css/muster.html");
  await page.evaluate(() => {
    const f = document.createElement("div");
    f.className = "b-vollflaeche";
    f.id = "probe-flaeche";
    f.innerHTML =
      '<form class="b-vollflaeche__form"><h1 class="b-vollflaeche__titel">Probe</h1><input class="b-feld"></form>';
    document.body.append(f);
  });
  const flaeche = page.locator("#probe-flaeche");
  const grund = await page.evaluate(() => {
    const s = document.createElement("span");
    s.style.color = "var(--grund)";
    document.body.append(s);
    const c = getComputedStyle(s).color;
    s.remove();
    return c;
  });
  await expect(flaeche).toHaveCSS("background-color", grund);
  const box = await flaeche.boundingBox();
  const hoehe = await page.evaluate(() => innerHeight);
  expect(box?.y).toBe(0);
  expect(box?.height).toBe(hoehe);
});
