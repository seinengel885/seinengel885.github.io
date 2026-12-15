import { describe, expect, it } from "vitest";
import { gleisAngebot, kaufe, kaufeGleis, kaufePlatz } from "./kauf.js";
import { abkoppeln, ankoppeln, neuesSpiel, richtungPasst, tick } from "./logik.js";
import { uebernehme } from "./speicher.js";
import { gleiseAm, plaetze } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

/** Spiel ohne Nachfrage mit reichlich Geld; der Zug steht am Rangierbahnhof in Richtung `+`. */
function reich() {
  const z = neuesSpiel();
  z.flaute = true;
  z.warten = [];
  z.geld = 10000;
  return z;
}

/** @param {Spiel} z */
function fertig(z) {
  for (let i = 0; i < 400 && z.zug.manoever; i++) tick(z, 0.05);
}

/** @param {Spiel} z @param {number[]} ids */
const typen = (z, ids) => ids.map((id) => z.wagen[id].typ).join("");

describe("Gleise eines Orts", () => {
  it("sind zu Beginn die vorgegebenen", () => {
    const z = neuesSpiel();
    // Nur Rangierbahnhof, Forst und Sägewerk starten mit einem Abstellgleis.
    expect(gleiseAm(z, "rangier")).toEqual([{ richtung: "+", nr: 0 }]);
    expect(gleiseAm(z, "forst")).toEqual([{ richtung: "-", nr: 0 }]);
    expect(gleiseAm(z, "saege")).toEqual([{ richtung: "+", nr: 0 }]);
    for (const ort of ["stadt", "dorf", "zeche"]) expect(gleiseAm(z, ort), ort).toEqual([]);
  });

  it("zählen je Richtung von der Strecke weg; gebaute kommen hinten an", () => {
    const z = reich();
    expect(kaufeGleis(z, "stadt", "-")).toBe(true);
    expect(kaufeGleis(z, "stadt", "+")).toBe(true);
    expect(kaufeGleis(z, "stadt", "+")).toBe(true);
    expect(gleiseAm(z, "stadt")).toEqual([
      { richtung: "-", nr: 0 },
      { richtung: "+", nr: 0 },
      { richtung: "+", nr: 1 },
    ]);
    expect(z.gleise["stadt:0"]).toEqual([]);
    expect(z.gleise["stadt:2"]).toEqual([]);
  });
});

describe("Gleis bauen", () => {
  it("kostet immer 300 €", () => {
    const z = reich();
    expect(gleisAngebot(z, "stadt", "-")?.preis).toBe(300);
    kaufeGleis(z, "stadt", "-");
    expect(z.geld).toBe(9700);
    expect(gleisAngebot(z, "stadt", "-")?.preis).toBe(300);
    expect(gleisAngebot(z, "dorf", "-")?.preis).toBe(300);
  });

  it("endet bei zwei Gleisen je Richtung, am Rangierbahnhof bei drei", () => {
    const z = reich();
    z.geld = 100000;
    for (const r of /** @type {const} */ (["+", "-"])) {
      while (kaufeGleis(z, "dorf", r));
      while (kaufeGleis(z, "rangier", r));
    }
    expect(gleiseAm(z, "dorf")).toHaveLength(4);
    expect(gleiseAm(z, "rangier")).toHaveLength(6);
    expect(gleisAngebot(z, "dorf", "+")).toBeNull();
  });

  it("geht nicht ohne Geld und nicht während des Rangierens", () => {
    const z = reich();
    z.geld = 299;
    expect(kaufeGleis(z, "stadt", "-")).toBe(false);
    z.geld = 1000;
    z.mehr = { "rangier:0": 2 };
    abkoppeln(z, 1, 0);
    expect(kaufeGleis(z, "stadt", "-")).toBe(false);
    expect(z.geld).toBe(1000);
  });

  it("geht nicht an der Zeche, solange sie nicht angeschlossen ist", () => {
    const z = reich();
    expect(gleisAngebot(z, "zeche", "+")).toBeNull();
    z.zeche = true;
    expect(gleisAngebot(z, "zeche", "+")?.preis).toBe(300);
  });

  it("gibt es an der Zeche für beide Fahrtrichtungen", () => {
    const z = reich();
    z.zeche = true;
    expect(gleisAngebot(z, "zeche", "-")?.preis).toBe(300);
  });
});

describe("Gebautes Gleis", () => {
  it("nimmt Wagen an und gibt sie wieder her, in seiner Richtung", () => {
    const z = reich();
    kaufeGleis(z, "rangier", "+");
    expect(richtungPasst(z, 1)).toBe(true);
    // Ein neues Gleis fasst nur einen Wagen.
    expect(abkoppeln(z, 0, 1)).toBe(false);
    kaufePlatz(z, "rangier", 1);
    expect(abkoppeln(z, 0, 1)).toBe(true);
    fertig(z);
    expect(typen(z, z.gleise["rangier:1"])).toBe("KP");
    expect(z.zug.wagen).toEqual([]);
    expect(ankoppeln(z, 1, 2)).toBe(true);
    fertig(z);
    expect(typen(z, z.zug.wagen)).toBe("PK");
  });

  it("lässt sich verlängern wie die anderen", () => {
    const z = reich();
    kaufeGleis(z, "stadt", "+");
    expect(plaetze(z, "stadt", 1)).toBe(1);
    expect(kaufePlatz(z, "stadt", 1)).toBe(true);
    expect(plaetze(z, "stadt", 1)).toBe(2);
  });

  it("nimmt gelieferte Wagen an, wenn die alten Rangiergleise voll sind", () => {
    const z = reich();
    z.gleise["rangier:0"] = [1, 2, 3];
    kaufeGleis(z, "rangier", "-");
    expect(kaufe(z, "wagenH")).toBe(true);
    expect(typen(z, z.gleise["rangier:1"])).toBe("H");
  });

  it("bleibt über das Speichern erhalten", () => {
    const z = reich();
    kaufeGleis(z, "forst", "+");
    const neu = uebernehme(JSON.parse(JSON.stringify(z)));
    expect(gleiseAm(neu, "forst")).toEqual(gleiseAm(z, "forst"));
    tick(neu, 0.05);
    expect(neu.gleise["forst:1"]).toEqual([]);
  });
});
