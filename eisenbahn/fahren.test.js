import { describe, expect, it } from "vitest";
import { naechsterHalt, schalte, setzePfeil } from "./fahren.js";
import { abkoppeln, neuesSpiel, tick } from "./logik.js";
import { abzweige } from "./netz.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

function still() {
  const z = neuesSpiel();
  z.flaute = true;
  z.warten = [];
  return z;
}

/** Setzt den fahrenden Zug auf ein Stück. @param {string} stueck @param {number} w */
function auf(stueck, w) {
  const z = still();
  z.zug.spur = [stueck];
  z.zug.w = w;
  z.zug.ort = null;
  z.zug.pfeil = null;
  return z;
}

describe("Netz", () => {
  it("bietet von außen geradeaus oder den Arm, aus dem Arm links oder rechts, in der Mitte alles", () => {
    expect(abzweige("NW+")).toEqual({ gerade: "NO+", rechts: "N+" });
    expect(abzweige("N-")).toEqual({ links: "NW-", rechts: "NO+" });
    expect(abzweige("N+")).toEqual({ gerade: "S-", links: "O-", rechts: "W-" });
  });

  it("lässt jede Kante in beide Richtungen befahren", () => {
    const gesehen = new Set(["N+"]);
    for (const k of gesehen) for (const n of Object.values(abzweige(k))) gesehen.add(n);
    expect(gesehen.size).toBe(16);
  });
});

describe("Hebel", () => {
  it("steht anfangs auf Stopp, der Zug wartet", () => {
    const z = still();
    for (let i = 0; i < 100; i++) tick(z, 0.05);
    expect(z.zug.ort).toBe("rangier");
  });

  it("hält auf Stopp am angekündigten Ort", () => {
    const z = still();
    expect(naechsterHalt(z)?.ort).toBe("rangier");
    schalte(z, "voll");
    tick(z, 0.05);
    expect(naechsterHalt(z)).toBeNull();
    schalte(z, "stopp");
    const angekuendigt = naechsterHalt(z)?.ort;
    expect(angekuendigt).toBeDefined();
    for (let i = 0; i < 1200 && !z.zug.ort; i++) tick(z, 0.05);
    expect(z.zug.ort).toBe(angekuendigt);
  });

  it("fährt auf Voll durch die Orte hindurch", () => {
    const z = still();
    schalte(z, "voll");
    let halte = 0;
    for (let i = 0; i < 600; i++) {
      tick(z, 0.05);
      if (z.zug.ort) halte++;
    }
    expect(halte).toBe(0);
  });
});

describe("Pfeile", () => {
  it("gelten nur am nächsten Knoten und erlöschen dann", () => {
    const z = auf("NW+", 100);
    setzePfeil(z, "links");
    expect(z.zug.pfeil).toBeNull();
    setzePfeil(z, "rechts");
    expect(z.zug.pfeil).toBe("rechts");
    schalte(z, "voll");
    for (let i = 0; i < 1200 && z.zug.spur.at(-1) !== "N+"; i++) tick(z, 0.05);
    expect(z.zug.spur.at(-1)).toBe("N+");
    expect(z.zug.pfeil).toBeNull();
  });

  it("schalten sich am Ende eines Arms selbst ein und lassen sich nur umschalten", () => {
    const z = auf("N-", 10);
    schalte(z, "voll");
    tick(z, 0.05);
    expect(z.zug.pfeil).toBe("rechts");
    setzePfeil(z, "rechts");
    expect(z.zug.pfeil).toBe("rechts");
    setzePfeil(z, "links");
    expect(z.zug.pfeil).toBe("links");
  });
});

describe("Rangieren nur in Gleisrichtung", () => {
  it("nimmt am Rangierbahnhof nur das Gleis, das zur Fahrtrichtung passt", () => {
    const z = still();
    expect(abkoppeln(z, 1, 1)).toBe(false);
    z.gleise["rangier:0"] = [];
    expect(abkoppeln(z, 1, 0)).toBe(true);
  });
});
