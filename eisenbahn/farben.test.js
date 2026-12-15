import { describe, expect, it } from "vitest";
import { wagenFarbe } from "./farben.js";

/** @param {import("./welt.js").Wagen["ladung"]} ladung */
const wagen = (ladung) => /** @type {import("./welt.js").Wagen} */ ({ typ: "P", ladung });

describe("Wagenfarbe", () => {
  it("hat drei verschiedene Stände: leer, halb, voll", () => {
    const leer = wagenFarbe(wagen(null)).fuell;
    const halb = wagenFarbe(wagen({ von: "stadt", nach: "dorf", ware: "P", seit: 0, anteil: 0.5 })).fuell;
    const voll = wagenFarbe(wagen({ von: "stadt", nach: "dorf", ware: "P", seit: 0, anteil: 1 })).fuell;
    expect(new Set([leer, halb, voll]).size).toBe(3);
  });
});
