import { describe, expect, it } from "vitest";
import { angebote, kaufe } from "./kauf.js";
import { abkoppeln, ankoppeln, fahre, neuesSpiel, tick } from "./logik.js";
import { HALT, haltepunkt, prellbock, WAGEN_LAENGE } from "./welt.js";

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
    const z = still();
    expect(abkoppeln(z, 1, 1)).toBe(true);
    expect(z.gleise["rangier:1"]).toEqual([]);
    lauf(z, 10);
    expect(typen(z, z.zug.wagen)).toBe("P");
    expect(typen(z, z.gleise["rangier:1"])).toBe("K");
    expect(z.zug.u).toBe(HALT);
    expect(z.zug.manoever).toBeNull();
  });

  it("holt die zuletzt abgestellten Wagen zuerst, in ihrer alten Reihenfolge", () => {
    const z = still();
    abkoppeln(z, 0, 1);
    lauf(z, 10);
    expect(typen(z, z.gleise["rangier:1"])).toBe("KP");
    ankoppeln(z, 1, 2);
    lauf(z, 10);
    expect(typen(z, z.zug.wagen)).toBe("PK");
    expect(z.gleise["rangier:1"]).toEqual([]);
  });

  it("verweigert ein volles Gleis und einen zu langen Zug", () => {
    const z = still();
    z.gleise["rangier:1"] = [];
    z.kraft = 2;
    expect(ankoppeln(z, 0, 1)).toBe(false);
    z.stufe = -2;
    expect(abkoppeln(z, 0, 1)).toBe(false);
  });

  it("nimmt während des Rangierens keinen zweiten Auftrag an", () => {
    const z = still();
    abkoppeln(z, 1, 1);
    expect(abkoppeln(z, 0, 1)).toBe(false);
  });
});

describe("Fahren", () => {
  it("fährt den kürzeren Weg, vorwärts ziehend oder rückwärts schiebend", () => {
    const vor = still();
    const start = vor.zug.s;
    fahre(vor, "dorf");
    tick(vor, 0.1);
    expect(vor.zug.s).toBeGreaterThan(start);
    const rueck = still();
    fahre(rueck, "forst");
    tick(rueck, 0.1);
    expect(rueck.zug.s).toBeLessThan(start);
    lauf(rueck, 20);
    expect(rueck.zug.ort).toBe("forst");
    expect(rueck.zug.s).toBeCloseTo(haltepunkt("forst"));
  });

  it("merkt sich das Ziel, solange rangiert wird", () => {
    const z = still();
    abkoppeln(z, 1, 1);
    fahre(z, "dorf");
    lauf(z, 30);
    expect(z.zug.ort).toBe("dorf");
    expect(typen(z, z.gleise["rangier:1"])).toBe("K");
  });

  it("fährt nicht zur Zeche, solange sie nicht angeschlossen ist", () => {
    const z = still();
    fahre(z, "zeche");
    expect(z.zug.ziel).toBeNull();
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
    fahre(z, "dorf");
    lauf(z, 30);
    expect(korn.ladung).toBeNull();
    expect(z.geld).toBeGreaterThan(0);
  });

  it("lädt abgestellte Wagen weiter, während der Zug weg ist", () => {
    const z = still();
    z.warten = [{ von: "rangier", nach: "dorf", ware: "H" }];
    fahre(z, "dorf");
    lauf(z, 20);
    expect(z.wagen[z.gleise["rangier:0"][0]].ladung?.nach).toBe("dorf");
  });

  it("gibt angefangene Fracht zurück, wenn der Zug vorher abfährt", () => {
    const z = still();
    z.warten = [{ von: "rangier", nach: "dorf", ware: "K" }];
    lauf(z, 2);
    fahre(z, "dorf");
    tick(z, 0.1);
    expect(z.warten).toHaveLength(1);
    expect(z.wagen[z.zug.wagen[1]].arbeit).toBeNull();
  });

  it("erzeugt mit der Zeit Nachfrage, je Strecke höchstens vier", () => {
    const z = neuesSpiel();
    z.zug.wagen = [];
    z.gleise["rangier:0"] = [];
    z.warten = [];
    lauf(z, 600);
    const forst = z.warten.filter((f) => f.von === "forst");
    expect(forst).toHaveLength(4);
    expect(z.warten.some((f) => f.ware === "C")).toBe(false);
  });
});

describe("Kaufen", () => {
  it("liefert neue Wagen auf den Rangierbahnhof", () => {
    const z = still();
    z.geld = 1000;
    expect(kaufe(z, "wagenP")).toBe(true);
    expect(z.geld).toBe(850);
    expect(typen(z, z.gleise["rangier:0"])).toBe("HPP");
  });

  it("schließt die Zeche samt erstem Kohlewagen an", () => {
    const z = still();
    z.geld = 600;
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
    z.gleise["rangier:1"] = [4, 5, 6];
    expect(kaufe(z, "wagenH")).toBe(false);
    expect(z.geld).toBe(10000);
  });
});

describe("Ausbau während des Rangierens", () => {
  it("fährt nach dem Gleisausbau trotzdem genau an den Prellbock", () => {
    const z = still();
    abkoppeln(z, 0, 1);
    z.stufe = 1;
    while (!z.zug.manoever?.zurueck) tick(z, 0.05);
    expect(z.zug.u).toBe(prellbock(z, "rangier") + 2 * WAGEN_LAENGE);
  });

  it("liefert nicht auf das Gleis, an dem gerade rangiert wird", () => {
    const z = still();
    z.geld = 1000;
    ankoppeln(z, 0, 1);
    kaufe(z, "wagenH");
    expect(typen(z, z.gleise["rangier:0"])).toBe("HP");
    expect(typen(z, z.gleise["rangier:1"])).toBe("H");
  });
});
