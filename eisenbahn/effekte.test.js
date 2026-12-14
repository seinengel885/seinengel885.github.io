import { describe, expect, it } from "vitest";
import { schalte } from "./fahren.js";
import { fahrzeug, lageHinten } from "./geometrie.js";
import { kaufeGleis } from "./kauf.js";
import { neuesSpiel, tick } from "./logik.js";
import { neuerRauch } from "./rauch.js";
import { standort, stellung } from "./signal.js";
import { gleiseAm, haltAm, ORTE } from "./welt.js";

describe("Rauch", () => {
  it("steigt nur auf, wenn die Lok sich bewegt, und verzieht sich wieder", () => {
    const rauch = neuerRauch();
    for (let i = 0; i <= 20; i++) rauch.wolken(i * 0.05, { x: 10, y: 10 });
    expect(rauch.wolken(1.05, { x: 10, y: 10 })).toEqual([]);
    for (let i = 0; i <= 20; i++) rauch.wolken(2 + i * 0.05, { x: 10 + i, y: 10 });
    expect(rauch.wolken(3.05, { x: 31, y: 10 }).length).toBeGreaterThan(3);
    expect(rauch.wolken(6, { x: 31, y: 10 })).toEqual([]);
  });

  it("zieht keine Spur, wenn die Lok springt (neues Spiel)", () => {
    const rauch = neuerRauch();
    rauch.wolken(0, { x: 10, y: 10 });
    expect(rauch.wolken(0.5, { x: 200, y: 300 })).toEqual([]);
  });
});

const RICHTUNGEN = /** @type {const} */ (["+", "-"]);

describe("Signale", () => {
  it("zeigen Halt nur dort und in der Richtung, wo der Zug auf Stopp steht", () => {
    const z = neuesSpiel();
    expect(stellung(z, "rangier", "+")).toBe("halt");
    expect(stellung(z, "rangier", "-")).toBe("fahrt");
    expect(stellung(z, "dorf", "+")).toBe("fahrt");
  });

  it("zeigen bei voller Fahrt überall Fahrt", () => {
    const z = neuesSpiel();
    schalte(z, "voll");
    tick(z, 0.05);
    expect(stellung(z, "rangier", "+")).toBe("fahrt");
  });

  it("stehen je Richtung rechts vom Gleis, vorn an der haltenden Lok, an verschiedenen Enden", () => {
    const z = neuesSpiel();
    z.zeche = true;
    for (const ort of ORTE) {
      for (const richtung of RICHTUNGEN) {
        z.zug.spur = [`${ort.kante}${richtung}`];
        z.zug.w = haltAm(ort, richtung);
        const lok = lageHinten(z.zug, 0);
        const fuss = standort(ort, richtung, z);
        expect(Math.hypot(fuss.x - lok.x, fuss.y - 6 - lok.y), `${ort.id}${richtung}`).toBeLessThan(30);
        // Bildschirm: y wächst nach unten, ein positives Kreuzprodukt ist rechts von der Fahrtrichtung.
        const quer = lok.dx * (fuss.y - 6 - lok.y) - lok.dy * (fuss.x - lok.x);
        expect(quer, `${ort.id}${richtung} rechts`).toBeGreaterThan(8);
      }
      const [a, b] = RICHTUNGEN.map((r) => standort(ort, r, z));
      expect(Math.hypot(a.x - b.x, a.y - b.y), ort.id).toBeGreaterThan(40);
    }
  });

  it("rücken von selbst gebauten Stumpfgleisen weg", () => {
    const z = neuesSpiel();
    z.zeche = true;
    z.geld = 100000;
    for (const ort of ORTE) for (const r of RICHTUNGEN) while (kaufeGleis(z, ort.id, r));
    const punkte = ORTE.flatMap((ort) =>
      gleiseAm(z, ort.id).flatMap(({ richtung, nr }) =>
        Array.from({ length: 40 }, (_, i) => fahrzeug(ort.id, -2 * i - 2, richtung, nr)),
      ),
    );
    for (const ort of ORTE) {
      for (const richtung of RICHTUNGEN) {
        const s = standort(ort, richtung, z);
        const nah = Math.min(...punkte.map((p) => Math.hypot(p.x - s.x, p.y - (s.y - 8))));
        expect(nah, `${ort.id}${richtung}`).toBeGreaterThan(7);
      }
    }
  });
});
