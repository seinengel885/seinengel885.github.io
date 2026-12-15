import { describe, expect, it } from "vitest";
import { neuesSpiel, tick } from "./logik.js";

/** @param {import("./welt.js").Spiel} z @param {number} sekunden */
function lauf(z, sekunden) {
  for (let i = 0; i < sekunden * 20; i++) tick(z, 0.05);
}

describe("Stillstand", () => {
  it("lässt im Bahnhof weder Zeit noch Nachfrage laufen, Beladen aber schon", () => {
    const z = neuesSpiel();
    z.warten = [{ von: "rangier", nach: "dorf", ware: "H" }];
    z.zug.wagen = [];
    z.gleise["rangier:0"] = [3];
    z.wagen[3].ladung = null;
    const takt = [...z.takt];
    lauf(z, 60);
    expect(z.zeit).toBe(0);
    expect(z.takt).toEqual(takt);
    // Der Holzwagen auf dem Gleis lädt trotzdem.
    expect(Object.values(z.wagen).find((w) => w.id === 3)?.ladung?.anteil).toBeGreaterThan(0);
  });
});
