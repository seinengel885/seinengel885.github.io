import { describe, expect, it, vi } from "vitest";
import { schalte } from "./fahren.js";
import { lohn } from "./fracht.js";
import { angebote, kaufe, kaufeGleis } from "./kauf.js";
import { abkoppeln, ankoppeln, neuesSpiel, tick } from "./logik.js";
import { ladeSpiel, speichere, uebernehme } from "./speicher.js";
import { entfernung, HALT, prellbock, STRECKEN, WAGEN_LAENGE } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

/** @param {Spiel} z @param {number} sekunden */
function lauf(z, sekunden) {
  for (let i = 0; i < sekunden * 20; i++) tick(z, 0.05);
}

/** Typen der Wagen in Reihenfolge. @param {Spiel} z @param {number[]} ids */
const typen = (z, ids) => ids.map((id) => z.wagen[id].typ).join("");

/** Spiel ohne Nachfrage, damit nur Fahrt und Kuppeln wirken. */
function still() {
  const z = neuesSpiel();
  z.flaute = true;
  z.warten = [];
  return z;
}

/** Wie `still`, aber mit leerem Gleis am Rangierbahnhof. */
function leer() {
  const z = still();
  z.gleise["rangier:0"] = [];
  return z;
}

describe("Start", () => {
  it("steht am Rangierbahnhof mit zwei Wagen im Zug und zweien auf dem Gleis", () => {
    const z = neuesSpiel();
    expect(z.zug.ort).toBe("rangier");
    expect(typen(z, z.zug.wagen)).toBe("PK");
    expect(typen(z, z.gleise["rangier:0"])).toBe("HP");
  });
});

describe("Abkuppeln und Ankuppeln", () => {
  it("lässt nur das Zugende auf dem Gleis stehen, ohne dass ein Wagen springt", () => {
    const z = leer();
    expect(abkoppeln(z, 1, 0)).toBe(true);
    expect(z.gleise["rangier:0"]).toEqual([]);
    lauf(z, 10);
    expect(typen(z, z.zug.wagen)).toBe("P");
    expect(typen(z, z.gleise["rangier:0"])).toBe("K");
    expect(z.zug.u).toBe(HALT);
    expect(z.zug.manoever).toBeNull();
  });

  it("holt die zuletzt abgestellten Wagen zuerst, in ihrer alten Reihenfolge", () => {
    const z = leer();
    abkoppeln(z, 0, 0);
    lauf(z, 10);
    expect(typen(z, z.gleise["rangier:0"])).toBe("KP");
    ankoppeln(z, 0, 2);
    lauf(z, 10);
    expect(typen(z, z.zug.wagen)).toBe("PK");
    expect(z.gleise["rangier:0"]).toEqual([]);
  });

  it("verweigert ein volles Gleis und einen zu langen Zug", () => {
    const z = still();
    z.kraft = 2;
    expect(ankoppeln(z, 0, 1)).toBe(false);
    z.mehr = {};
    expect(abkoppeln(z, 0, 0)).toBe(false);
  });

  it("nimmt während des Rangierens keinen zweiten Auftrag an", () => {
    const z = leer();
    abkoppeln(z, 1, 0);
    expect(abkoppeln(z, 0, 0)).toBe(false);
  });

  it("rangiert erst zu Ende, bevor der Zug abfährt", () => {
    const z = leer();
    abkoppeln(z, 1, 0);
    schalte(z, "voll");
    lauf(z, 30);
    expect(z.zug.ort).toBeNull();
    expect(typen(z, z.gleise["rangier:0"])).toBe("K");
  });
});

describe("Fracht", () => {
  it("lädt wartende Fracht in den stehenden Zug und zahlt am Ziel", () => {
    const z = still();
    z.warten = [{ von: "rangier", nach: "dorf", ware: "K" }];
    lauf(z, 7);
    const korn = z.wagen[z.zug.wagen[1]];
    expect(korn.ladung?.nach).toBe("dorf");
    expect(z.warten).toEqual([]);
    z.zug.ort = "dorf";
    lauf(z, 30);
    expect(korn.ladung).toBeNull();
    expect(z.geld).toBeGreaterThan(0);
  });

  it("lädt abgestellte Wagen weiter, während der Zug weg ist", () => {
    const z = still();
    z.warten = [{ von: "rangier", nach: "dorf", ware: "H" }];
    schalte(z, "voll");
    lauf(z, 20);
    expect(z.wagen[z.gleise["rangier:0"][0]].ladung?.nach).toBe("dorf");
  });

  it("behält den Ladestand bei der Abfahrt und lädt am Herkunftsort weiter", () => {
    const z = still();
    z.warten = [{ von: "rangier", nach: "dorf", ware: "K" }];
    const korn = z.wagen[z.zug.wagen[1]];
    lauf(z, 3);
    schalte(z, "voll");
    lauf(z, 1);
    expect(korn.ladung?.anteil).toBeCloseTo(0.5, 1);
    expect(z.warten).toEqual([]);
    schalte(z, "stopp");
    z.zug.ort = "rangier";
    lauf(z, 4);
    expect(korn.ladung?.anteil).toBe(1);
  });

  it("gibt eine kaum begonnene Ladung bei der Abfahrt zurück", () => {
    const z = still();
    z.warten = [{ von: "rangier", nach: "dorf", ware: "K" }];
    lauf(z, 0.2);
    schalte(z, "voll");
    tick(z, 0.05);
    expect(z.wagen[z.zug.wagen[1]].ladung).toBeNull();
    expect(z.warten).toHaveLength(1);
  });

  it("leert beim Entladen den Stand und zahlt anteilig", () => {
    const z = still();
    z.zug.ort = "saege";
    const korn = z.wagen[z.zug.wagen[1]];
    korn.ladung = { von: "stadt", nach: "saege", ware: "K", seit: -1000, anteil: 1 };
    const voll = lohn(z, /** @type {import("./welt.js").Ladung} */ ({ ...korn.ladung }));
    lauf(z, 3);
    expect(korn.ladung?.anteil).toBeCloseTo(0.5, 1);
    expect(z.geld).toBeGreaterThan(0);
    expect(z.geld).toBeLessThan(voll);
    lauf(z, 4);
    expect(korn.ladung).toBeNull();
    expect(z.geld).toBe(voll);
  });

  it("zahlt für einen halb geladenen Wagen nur die Hälfte", () => {
    const z = still();
    z.zug.ort = "saege";
    const korn = z.wagen[z.zug.wagen[1]];
    korn.ladung = { von: "stadt", nach: "saege", ware: "K", seit: -1000, anteil: 0.5 };
    const voll = lohn(z, /** @type {import("./welt.js").Ladung} */ ({ ...korn.ladung, anteil: 1 }));
    lauf(z, 4);
    expect(korn.ladung).toBeNull();
    expect(z.geld).toBeCloseTo(voll / 2, -1);
  });

  it("zahlt nach dem Abstand der Orte, in beide Richtungen gleich", () => {
    const z = still();
    const nah = { von: "zeche", nach: "dorf", ware: /** @type {const} */ ("K"), seit: -1000, anteil: 1 };
    const weit = { ...nah, von: "dorf", nach: "forst" };
    expect(lohn(z, nah)).toBe(20);
    expect(lohn(z, weit)).toBeGreaterThan(20);
    expect(lohn(z, { ...weit, von: "forst", nach: "dorf" })).toBe(lohn(z, weit));
  });

  it("zählt das Dorf unten rechts als weit von der Stadt, das Sägewerk oben rechts als nah", () => {
    expect(entfernung("stadt", "dorf")).toBeGreaterThan(entfernung("stadt", "saege"));
  });

  it("hat am Sägewerk und an der Zeche Fahrgäste in beide Richtungen, höchstens einen wartend", () => {
    for (const ort of ["saege", "zeche"]) {
      const p = STRECKEN.filter((s) => s.ware === "P" && [s.von, s.nach].includes(ort));
      expect(p.map((s) => [s.von, s.nach].sort().join())).toEqual(Array(2).fill([ort, "stadt"].sort().join()));
      expect(p.every((s) => s.max === 1 && s.klein)).toBe(true);
    }
  });

  it("erzeugt mit der Zeit Nachfrage, je Strecke nur bis zum Lager des Ortes", () => {
    const z = neuesSpiel();
    z.zug.wagen = [];
    z.gleise["rangier:0"] = [];
    z.warten = [];
    // Nachfrage wächst nur während der Fahrt.
    schalte(z, "voll");
    lauf(z, 600);
    const forst = z.warten.filter((f) => f.von === "forst");
    expect(forst).toHaveLength(2);
    expect(z.warten.filter((f) => f.von === "saege")).toHaveLength(1);
    z.ausbau = { forst: 2 };
    lauf(z, 1200);
    expect(z.warten.filter((f) => f.von === "forst")).toHaveLength(4);
    expect(z.warten.some((f) => f.ware === "C")).toBe(false);
  });
});

describe("Kaufen", () => {
  it("liefert neue Wagen auf den Rangierbahnhof", () => {
    const z = still();
    z.geld = 1000;
    z.mehr = { "rangier:0": 2 };
    expect(kaufe(z, "wagenP")).toBe(true);
    expect(z.geld).toBe(850);
    expect(typen(z, z.gleise["rangier:0"])).toBe("HPP");
  });

  it("schließt die Zeche samt erstem Kohlewagen an", () => {
    const z = still();
    z.geld = 600;
    z.mehr = { "rangier:0": 2 };
    expect(angebote(z).find((a) => a.id === "wagenC")).toBeUndefined();
    expect(kaufe(z, "zeche")).toBe(true);
    expect(z.zeche).toBe(true);
    expect(Object.values(z.wagen).some((w) => w.typ === "C")).toBe(true);
    expect(angebote(z).find((a) => a.id === "wagenC")).toBeDefined();
  });

  it("verkauft nichts ohne Geld oder ohne Platz", () => {
    const z = still();
    expect(kaufe(z, "kraft")).toBe(false);
    z.geld = 10000;
    z.gleise["rangier:0"] = [1, 2, 3];
    z.mehr = { "rangier:0": 3 };
    z.gleise["rangier:0"] = [1, 2, 3, 4, 5, 6];
    expect(kaufe(z, "wagenH")).toBe(false);
    expect(z.geld).toBe(10000);
  });
});

describe("Ausbau während des Rangierens", () => {
  it("fährt nach dem Gleisausbau trotzdem genau an den Prellbock", () => {
    const z = leer();
    abkoppeln(z, 0, 0);
    z.mehr = { "rangier:0": 3 };
    while (!z.zug.manoever?.zurueck) tick(z, 0.05);
    expect(z.zug.u).toBe(prellbock(z, "rangier") + 2 * WAGEN_LAENGE);
  });

  it("liefert nicht auf das Gleis, an dem gerade rangiert wird", () => {
    const z = still();
    z.geld = 2000;
    kaufeGleis(z, "rangier", "+");
    ankoppeln(z, 0, 1);
    kaufe(z, "wagenH");
    expect(typen(z, z.gleise["rangier:0"])).toBe("HP");
    expect(typen(z, z.gleise["rangier:1"])).toBe("H");
  });
});

describe("Alter Spielstand", () => {
  /** Stand, wie ihn die erste Fassung gespeichert hat. */
  function alt() {
    const z = JSON.parse(JSON.stringify(neuesSpiel()));
    z.takt = z.takt.slice(0, 7);
    z.wagen[1].ladung = { von: "stadt", nach: "dorf", ware: "P", seit: 0 };
    z.wagen[1].arbeit = null;
    z.wagen[2].ladung = null;
    z.wagen[2].arbeit = { fracht: { von: "rangier", nach: "dorf", ware: "K" }, rest: 1.5 };
    return z;
  }

  it("behält volle und angefangene Ladungen", () => {
    const z = uebernehme(alt());
    expect(z.wagen[1].ladung?.anteil).toBe(1);
    expect(z.wagen[2].ladung?.anteil).toBeCloseTo(0.75);
    expect(z.wagen[2].ladung?.nach).toBe("dorf");
    expect("arbeit" in z.wagen[2]).toBe(false);
  });

  it("überschwemmt die neue Strecke nicht mit Nachfrage", () => {
    const z = uebernehme(alt());
    z.warten = [];
    lauf(z, 5);
    expect(z.takt).toHaveLength(STRECKEN.length);
    expect(z.takt.every(Number.isFinite)).toBe(true);
    expect(z.warten).toEqual([]);
  });
});

describe("Gesperrter Browserspeicher", () => {
  it("startet ein neues Spiel, statt abzubrechen", () => {
    const gesperrt = () => {
      throw new Error("gesperrt");
    };
    vi.stubGlobal("localStorage", { getItem: gesperrt, setItem: gesperrt });
    const z = ladeSpiel();
    expect(z.zug.ort).toBe("rangier");
    expect(() => speichere(z)).not.toThrow();
    vi.unstubAllGlobals();
  });
});
