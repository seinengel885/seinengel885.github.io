import { describe, expect, it } from "vitest";
import { fahre, neuesSpiel, tick } from "./logik.js";
import { neuerRauch } from "./rauch.js";
import { stellung } from "./signal.js";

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
  it("zeigen am Ziel Halt und überall sonst Fahrt", () => {
    const z = neuesSpiel();
    fahre(z, "dorf");
    expect(stellung(z, "dorf")).toBe("halt");
    expect(stellung(z, "rangier")).toBe("fahrt");
    expect(stellung(z, "stadt")).toBe("fahrt");
  });

  it("bleiben auf Halt, wo der Zug steht", () => {
    const z = neuesSpiel();
    tick(z, 0.05);
    expect(stellung(z, "rangier")).toBe("halt");
    expect(stellung(z, "dorf")).toBe("fahrt");
  });
});
