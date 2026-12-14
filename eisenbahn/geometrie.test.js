import { describe, expect, it } from "vitest";
import { fahrzeug, lageHinten, punktAuf } from "./geometrie.js";
import { abzweige, BREITE, HOEHE, laenge, PULT, verbinder } from "./netz.js";
import { haltAm, masse, ORTE, PLATZ, WAGEN_LAENGE } from "./welt.js";

/** @param {{x: number, y: number}} a @param {{x: number, y: number}} b */
const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const RICHTUNGEN = ["NW", "NO", "SO", "SW", "N", "O", "S", "W"].flatMap((k) => [`${k}+`, `${k}-`]);
/** Alle Gleise außer den Stumpfgleisen als Punktwolke. */
const NETZ = RICHTUNGEN.flatMap((k) =>
  [k, ...Object.values(abzweige(k)).map((n) => verbinder(k, n))].flatMap((s) =>
    Array.from({ length: Math.ceil(laenge(s) / 2) + 1 }, (_, i) => ({ kante: k.slice(0, -1), ...punktAuf(s, i * 2) })),
  ),
);
/** Längstes Stumpfgleis: fünf Plätze am Rangierbahnhof. @param {string} ort */
const tief = (ort) => masse(ort).vorlauf + 5 * WAGEN_LAENGE;

describe("Netz im Feld", () => {
  it("ist an jedem Knoten ohne Sprung verbunden und bleibt im Spielfeld", () => {
    for (const k of RICHTUNGEN) {
      for (const n of Object.values(abzweige(k))) {
        const v = verbinder(k, n);
        expect(abstand(punktAuf(k, laenge(k)), punktAuf(v, 0))).toBeLessThan(0.5);
        expect(abstand(punktAuf(v, laenge(v)), punktAuf(n, 0))).toBeLessThan(0.5);
      }
    }
    for (const p of NETZ) {
      expect(p.x).toBeGreaterThan(10);
      expect(p.x).toBeLessThan(BREITE - 10);
      expect(p.y).toBeGreaterThan(10);
      expect(p.y).toBeLessThan(HOEHE - 10);
    }
  });
});

describe("Orte", () => {
  it("fassen Weiche und Halt je Richtung auf dem Kern ihrer Kante", () => {
    for (const ort of ORTE) {
      for (const r of /** @type {const} */ (["+", "-"])) {
        expect(haltAm(ort, r), ort.id).toBeGreaterThan(0);
        expect(haltAm(ort, r), ort.id).toBeLessThanOrEqual(laenge(`${ort.kante}${r}`));
      }
      expect(masse(ort.id).weiche).toBeLessThan(laenge(`${ort.kante}+`));
      // Der längste Zug (fünf Wagen) steht zum Rangieren ganz hinter der Weiche.
      expect(masse(ort.id).halt, ort.id).toBeGreaterThanOrEqual(5 * WAGEN_LAENGE + 8);
    }
  });

  it("haben Stumpfgleise, die frei von anderen Gleisen liegen", () => {
    for (const ort of ORTE) {
      ort.gleise.forEach((_, g) => {
        for (let u = -masse(ort.id).vorlauf; u >= -tief(ort.id); u -= 2) {
          const p = fahrzeug(ort.id, u, g);
          const nah = Math.min(...NETZ.filter((q) => q.kante !== ort.kante).map((q) => abstand(p, q)));
          expect(nah, `${ort.id}:${g} bei ${u}`).toBeGreaterThan(11);
        }
      });
    }
  });

  it("halten die Wagen auf den Stumpfgleisen im Abstand, in Gleisrichtung", () => {
    for (const ort of ORTE) {
      ort.gleise.forEach((_, g) => {
        for (let u = 0; u > -tief(ort.id); u -= 2) {
          const d = abstand(fahrzeug(ort.id, u, g), fahrzeug(ort.id, u - WAGEN_LAENGE, g));
          expect(d, `${ort.id}:${g} bei ${u}`).toBeGreaterThan(14);
          expect(d, `${ort.id}:${g} bei ${u}`).toBeLessThan(17.5);
          const p = fahrzeug(ort.id, u - 4, g);
          const vor = fahrzeug(ort.id, u - 3.5, g);
          const zurueck = fahrzeug(ort.id, u - 4.5, g);
          const gleich = (p.dx * (vor.x - zurueck.x) + p.dy * (vor.y - zurueck.y)) / abstand(vor, zurueck);
          expect(gleich, `${ort.id}:${g} bei ${u}`).toBeGreaterThan(0.98);
        }
      });
    }
  });
});

describe("Zeche", () => {
  it("liegt am Arm nach 9 Uhr, ihr Stumpfgleis läuft nach unten", () => {
    expect(ORTE.find((o) => o.id === "zeche")?.kante).toBe("W");
    const ende = fahrzeug("zeche", -90, 0);
    expect(ende.y - fahrzeug("zeche", 0, 0).y).toBeGreaterThan(45);
    expect(Math.abs(ende.dy)).toBeGreaterThan(0.9);
  });
});

describe("Stellpult", () => {
  it("hat unten rechts im Feld Platz: weder Gleis noch Stumpfgleis liegt darunter", () => {
    const stumpf = ORTE.flatMap((ort) =>
      ort.gleise.flatMap((_, g) => Array.from({ length: 60 }, (_, i) => fahrzeug(ort.id, -2 * i, g))),
    );
    for (const p of [...NETZ, ...stumpf]) {
      expect(p.x < PULT.x - 8 || p.y < PULT.y - 8, `${p.x.toFixed()}/${p.y.toFixed()}`).toBe(true);
    }
  });

  it("ist groß genug für Pfeil, Hebel und Pfeil", () => {
    expect((BREITE - PULT.x) / BREITE).toBeGreaterThan(0.42);
    expect((HOEHE - PULT.y) / HOEHE).toBeGreaterThan(0.24);
  });
});

describe("Ortsbild", () => {
  it("liegt im Feld direkt am Bahnsteig, ohne sich mit einem anderen Ort zu überdecken", () => {
    for (const ort of ORTE) {
      const [x, y] = PLATZ[ort.id];
      const mitte = punktAuf(`${ort.kante}${ort.gleise[0]}`, masse(ort.id).weiche + (masse(ort.id).halt + 30) / 2);
      expect(abstand({ x, y }, mitte), ort.id).toBeLessThan(65);
      for (const andere of ORTE.filter((o) => o !== ort)) {
        const [ax, ay] = PLATZ[andere.id];
        expect(Math.max(Math.abs(x - ax) / 1.4, Math.abs(y - ay)), `${ort.id}/${andere.id}`).toBeGreaterThan(40);
      }
    }
  });
});

describe("Wagen hinter der Lok", () => {
  it("folgen ihr über einen Abzweig", () => {
    const zug = { spur: ["NW+", verbinder("NW+", "N+"), "N+"], w: 5 };
    for (let d = 0; d < 80; d += WAGEN_LAENGE) {
      const a = lageHinten(zug, d);
      const b = lageHinten(zug, d + WAGEN_LAENGE);
      expect(abstand(a, b)).toBeGreaterThan(14);
      expect(abstand(a, b)).toBeLessThanOrEqual(16.01);
    }
  });
});
