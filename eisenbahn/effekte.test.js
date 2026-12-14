import { describe, expect, it } from "vitest";
import { schalte } from "./fahren.js";
import { lageHinten } from "./geometrie.js";
import { neuesSpiel, tick } from "./logik.js";
import { neuerRauch } from "./rauch.js";
import { standort, stellung } from "./signal.js";
import { haltAm, ORTE } from "./welt.js";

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

describe("Signale", () => {
  it("zeigen Halt, wo der Zug auf Stopp steht, sonst Fahrt", () => {
    const z = neuesSpiel();
    expect(stellung(z, "rangier")).toBe("halt");
    expect(stellung(z, "dorf")).toBe("fahrt");
  });

  it("zeigen bei voller Fahrt überall Fahrt", () => {
    const z = neuesSpiel();
    schalte(z, "voll");
    tick(z, 0.05);
    expect(stellung(z, "rangier")).toBe("fahrt");
  });
});

describe("Standort des Signals", () => {
  it("ist aus beiden Richtungen vorn an der haltenden Lok", () => {
    const z = neuesSpiel();
    z.zeche = true;
    for (const ort of ORTE) {
      for (const richtung of /** @type {const} */ (["+", "-"])) {
        z.zug.ort = ort.id;
        z.zug.spur = [`${ort.kante}${richtung}`];
        z.zug.w = haltAm(ort, richtung);
        const lok = lageHinten(z.zug, 0);
        const fuss = standort(z, ort);
        expect(Math.hypot(fuss.x - lok.x, fuss.y - 6 - lok.y), `${ort.id}${richtung}`).toBeLessThan(25);
      }
    }
  });
});
