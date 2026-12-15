import { describe, expect, it } from "vitest";
import { fahrzeug, lageHinten, punktAuf, stumpf } from "./geometrie.js";
import { abzweige, BREITE, HOEHE, laenge, PULT, verbinder } from "./netz.js";
import { bahnsteig, haltAm, MAX_KRAFT, masse, maxJeRichtung, ORTE, PLATZ, WAGEN_LAENGE } from "./welt.js";

/** @param {{x: number, y: number}} a @param {{x: number, y: number}} b */
const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const RICHTUNGEN = ["NW", "NO", "SO", "SW", "N", "O", "S", "W"].flatMap((k) => [`${k}+`, `${k}-`]);
/** Alle Gleise außer den Stumpfgleisen als Punktwolke. */
const NETZ = RICHTUNGEN.flatMap((k) =>
  [k, ...Object.values(abzweige(k)).map((n) => verbinder(k, n))].flatMap((s) =>
    Array.from({ length: Math.ceil(laenge(s) / 2) + 1 }, (_, i) => ({ kante: k.slice(0, -1), ...punktAuf(s, i * 2) })),
  ),
);
/** Alle reservierten Plätze für Stumpfgleise, ob gebaut oder nicht. */
const PLAETZE = ORTE.flatMap((ort) =>
  /** @type {const} */ (["+", "-"]).flatMap((richtung) =>
    Array.from({ length: maxJeRichtung(ort.id) }, (_, nr) => ({
      ort,
      richtung,
      nr,
      name: `${ort.id}${richtung}${nr}`,
    })),
  ),
);
/** Ortsmaße entlang eines voll ausgebauten Stumpfgleises, ab dem ersten Stellplatz. @param {string} ort */
const tief = (ort) => {
  const ende = masse(ort).vorlauf + MAX_KRAFT * WAGEN_LAENGE;
  return Array.from({ length: Math.floor((ende - masse(ort).vorlauf) / 2) + 1 }, (_, i) => -masse(ort).vorlauf - 2 * i);
};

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
      // Der längste Zug steht ganz hinter der Weiche, in jeder Richtung.
      for (const r of /** @type {const} */ (["+", "-"])) {
        expect(masse(ort.id, r).halt, `${ort.id}${r}`).toBeGreaterThanOrEqual(MAX_KRAFT * WAGEN_LAENGE);
      }
    }
  });

  it("haben einen Bahnsteig, an dem der längste Zug in beiden Richtungen mit Lok und allen Wagen steht", () => {
    for (const ort of ORTE) {
      const { von, bis } = bahnsteig(ort);
      const vorn = haltAm(ort, "+");
      const gegen = laenge(`${ort.kante}+`) - haltAm(ort, "-");
      // Plus-Zug: Lok am Ende des Bahnsteigs, Minus-Zug: Lok an seinem Anfang.
      expect(vorn - MAX_KRAFT * WAGEN_LAENGE - WAGEN_LAENGE / 2, ort.id).toBeGreaterThanOrEqual(von);
      expect(vorn, ort.id).toBeLessThanOrEqual(bis);
      expect(gegen, ort.id).toBeGreaterThanOrEqual(von);
      expect(gegen + MAX_KRAFT * WAGEN_LAENGE + WAGEN_LAENGE / 2, ort.id).toBeLessThanOrEqual(bis + 2);
      expect(bis - von, ort.id).toBeLessThan(135);
    }
  });

  it("haben für jedes reservierte Stumpfgleis die volle Länge im Feld, frei von anderen Gleisen", () => {
    for (const { ort, richtung, nr, name } of PLAETZE) {
      expect(stumpf(ort.id, richtung, nr).l.at(-1), name).toBeGreaterThan(-Math.min(...tief(ort.id)) + 9);
      for (const u of tief(ort.id)) {
        const p = fahrzeug(ort.id, u, richtung, nr);
        const nah = Math.min(...NETZ.filter((q) => q.kante !== ort.kante).map((q) => abstand(p, q)));
        expect(nah, `${name} bei ${u}`).toBeGreaterThan(11);
        expect(Math.min(p.x, p.y, BREITE - p.x, HOEHE - p.y), `${name} bei ${u}`).toBeGreaterThan(7);
      }
    }
  });

  it("lassen zwischen den Stumpfgleisen Platz für die Wagen", () => {
    const punkte = PLAETZE.flatMap((s) =>
      tief(s.ort.id)
        // Kurz hinter der Weiche laufen die Gleise eines Fächers noch zusammen.
        .filter((u) => u <= -36)
        .map((u) => ({ ...s, ...fahrzeug(s.ort.id, u, s.richtung, s.nr) })),
    );
    // Ein expect je Paar wäre zu langsam (über eine halbe Million Paare): erst den engsten Abstand suchen.
    let eng = { name: "", d: Number.POSITIVE_INFINITY };
    for (const [i, a] of punkte.entries()) {
      for (const b of punkte.slice(i + 1)) {
        const d = a.name === b.name ? Number.POSITIVE_INFINITY : abstand(a, b);
        if (d < eng.d) eng = { name: `${a.name}/${b.name}`, d };
      }
    }
    expect(eng.d, eng.name).toBeGreaterThan(10.5);
  });

  it("halten die Wagen auf den Stumpfgleisen im Abstand, in Gleisrichtung", () => {
    for (const { ort, richtung, nr, name } of PLAETZE) {
      for (let u = 0; u > Math.min(...tief(ort.id)); u -= 2) {
        const bei = (/** @type {number} */ v) => fahrzeug(ort.id, v, richtung, nr);
        const d = abstand(bei(u), bei(u - WAGEN_LAENGE));
        expect(d, `${name} bei ${u}`).toBeGreaterThan(14);
        expect(d, `${name} bei ${u}`).toBeLessThan(17.5);
        const p = bei(u - 4);
        const vor = bei(u - 3.5);
        const zurueck = bei(u - 4.5);
        const gleich = (p.dx * (vor.x - zurueck.x) + p.dy * (vor.y - zurueck.y)) / abstand(vor, zurueck);
        expect(gleich, `${name} bei ${u}`).toBeGreaterThan(0.98);
      }
    }
  });
});

describe("Zeche", () => {
  it("liegt am Arm nach 9 Uhr, ihre Stumpfgleise zweigen im rechten Winkel zur Strecke ab", () => {
    expect(ORTE.find((o) => o.id === "zeche")?.kante).toBe("W");
    for (const richtung of /** @type {const} */ (["+", "-"])) {
      const ende = fahrzeug("zeche", -84, richtung);
      expect(Math.abs(ende.dy), richtung).toBeGreaterThan(0.9);
      // Die Strecke liegt waagrecht, die Gleise gehen hoch bzw. runter.
      expect(Math.abs(ende.y - fahrzeug("zeche", 0, richtung).y), richtung).toBeGreaterThan(40);
    }
  });
});

describe("Stellpult", () => {
  it("hat unten rechts im Feld Platz: weder Gleis noch Stumpfgleis liegt darunter", () => {
    const stuempfe = PLAETZE.flatMap((s) => tief(s.ort.id).map((u) => fahrzeug(s.ort.id, u, s.richtung, s.nr)));
    for (const p of [...NETZ, ...stuempfe]) {
      // Höchstens der Rand des Gleisbetts (halbe Breite 5,5) reicht an die runde Ecke des Pults.
      const luft = Math.hypot(Math.max(0, PULT.x - p.x), Math.max(0, PULT.y - p.y));
      expect(luft, `${p.x.toFixed()}/${p.y.toFixed()}`).toBeGreaterThan(5);
    }
  });

  it("ist groß genug für Pfeil, Hebel und Pfeil", () => {
    expect((BREITE - PULT.x) / BREITE).toBeGreaterThan(0.42);
    expect(HOEHE - PULT.y).toBeGreaterThanOrEqual(130);
  });
});

describe("Ortsbild", () => {
  it("liegt im Feld direkt am Bahnsteig, ohne sich mit einem anderen Ort zu überdecken", () => {
    for (const ort of ORTE) {
      const [x, y] = PLATZ[ort.id];
      const mitte = punktAuf(
        `${ort.kante}${ort.gleise[0] ?? "+"}`,
        masse(ort.id).weiche + (masse(ort.id).halt + 30) / 2,
      );
      expect(abstand({ x, y }, mitte), ort.id).toBeLessThan(70);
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
