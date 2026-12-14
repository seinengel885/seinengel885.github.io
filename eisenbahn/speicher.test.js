import { describe, expect, it } from "vitest";
import { tick } from "./logik.js";
import { uebernehme } from "./speicher.js";

/** Wörtlicher Stand des Ringspiels (Version 37), mitten im Rangieren am Dorf. */
const RING_STAND = `{"zug":{"wagen":[1,2],"s":500,"u":40,"ort":"dorf","ziel":null,
"manoever":{"art":"ab","gleis":0,"anzahl":1,"zurueck":false}},
"wagen":{"1":{"id":1,"typ":"P","ladung":{"von":"stadt","nach":"dorf","ware":"P","seit":3,"anteil":1}},
"2":{"id":2,"typ":"K","ladung":{"von":"rangier","nach":"dorf","ware":"K","seit":5,"anteil":0.5}},
"3":{"id":3,"typ":"H","ladung":null},"4":{"id":4,"typ":"P","ladung":null}},
"gleise":{"stadt:0":[],"forst:0":[],"rangier:0":[3,4],"rangier:1":[],"dorf:0":[],"zeche:0":[],"saege:0":[]},
"warten":[],"takt":[22,24,60,30,34,48,56,60],"geliefert":{"dorf":9},
"zeit":100,"geld":420,"kraft":4,"tempo":1,"stufe":1,"zeche":true}`;

describe("Stand aus dem Ringspiel", () => {
  it("behält Geld, Ausbauten und jeden Wagen; der Zug steht am Rangierbahnhof", () => {
    const alt = JSON.parse(RING_STAND);
    const z = uebernehme(JSON.parse(RING_STAND));
    expect([z.geld, z.kraft, z.tempo, z.stufe, z.zeche]).toEqual([420, 4, 1, 1, true]);
    expect(z.geliefert).toEqual(alt.geliefert);
    expect(z.wagen).toEqual(alt.wagen);
    expect(z.gleise).toEqual(alt.gleise);
    expect(z.zug.wagen).toEqual([1, 2]);
    expect(z.zug.ort).toBe("rangier");
    expect(z.zug.fahrt).toBe("stopp");
    expect(z.zug.manoever).toBeNull();
    z.flaute = true;
    tick(z, 0.05);
    expect(z.zug.ort).toBe("rangier");
  });
});
