import { describe, expect, it } from "vitest";
import { BREITE, fahrzeug, HOEHE, punkt } from "./geometrie.js";
import { ORTE, RING, UEBERGANG, WAGEN_LAENGE, weiche } from "./welt.js";

/** @param {{x: number, y: number}} a @param {{x: number, y: number}} b */
const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe("Ring", () => {
  it("ist geschlossen, ohne Sprünge und bleibt im Spielfeld", () => {
    for (let s = 0; s < RING; s += 4) {
      const p = punkt(s);
      expect(abstand(p, punkt(s + 4))).toBeLessThanOrEqual(4.01);
      expect(abstand(p, punkt(s + 4))).toBeGreaterThan(3.9);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(BREITE);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(HOEHE);
    }
  });

  it("zweigt Stumpfgleise ohne Sprung nach innen ab, das zweite weiter innen", () => {
    const w = weiche("rangier");
    expect(abstand(fahrzeug("rangier", 0, 0), punkt(w))).toBeLessThan(0.01);
    for (let u = 20; u > -60; u -= 2) {
      expect(abstand(fahrzeug("rangier", u, 1), fahrzeug("rangier", u - 2, 1))).toBeLessThan(7);
    }
    const mitte = { x: BREITE / 2, y: HOEHE / 2 };
    const ring = abstand(punkt(w - 40), mitte);
    const eins = abstand(fahrzeug("rangier", -40, 0), mitte);
    expect(eins).toBeLessThan(ring);
    expect(abstand(fahrzeug("rangier", -40, 1), mitte)).toBeLessThan(eins);
  });
});

describe("Wagen auf Stumpfgleisen", () => {
  it("halten auch in Kurven ihren Abstand, bei jeder Ausbaustufe", () => {
    for (const ort of ORTE) {
      for (let g = 0; g < ort.gleise; g++) {
        for (let u = 0; u > -(UEBERGANG + 5 * WAGEN_LAENGE); u -= 2) {
          const d = abstand(fahrzeug(ort.id, u, g), fahrzeug(ort.id, u - WAGEN_LAENGE, g));
          expect(d, `${ort.id}:${g} bei ${u}`).toBeGreaterThan(14); // ein Wagen ist 13 lang
          expect(d, `${ort.id}:${g} bei ${u}`).toBeLessThan(17.5);
        }
      }
    }
  });
});

describe("Lage auf Stumpfgleisen", () => {
  it("zeigt in Richtung des Gleises, damit der Wagen auf den Schienen liegt", () => {
    for (const ort of ORTE) {
      for (let u = -4; u > -100; u -= 4) {
        const p = fahrzeug(ort.id, u, 0);
        const vor = fahrzeug(ort.id, u + 0.5, 0);
        const zurueck = fahrzeug(ort.id, u - 0.5, 0);
        const laenge = abstand(vor, zurueck);
        const gleich = (p.dx * (vor.x - zurueck.x) + p.dy * (vor.y - zurueck.y)) / laenge;
        expect(gleich, `${ort.id} bei ${u}`).toBeGreaterThan(0.98);
      }
    }
  });
});
