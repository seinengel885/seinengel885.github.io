import { beforeAll, describe, expect, it } from "vitest";

/** @type {any} */
let l;
beforeAll(async () => {
  await import("./sw-logik.js");
  l = /** @type {any} */ (globalThis).swLogik;
});

const SCOPE = "https://probe.example/vorlage/";

describe("zielUrl", () => {
  it("löst relative Pfade gegen den Scope auf", () => {
    expect(l.zielUrl("./", SCOPE)).toBe(SCOPE);
    expect(l.zielUrl("/vorlage/#x", SCOPE)).toBe("https://probe.example/vorlage/#x");
  });
  it("fremde Herkunft fällt auf den Scope zurück", () => {
    expect(l.zielUrl("https://boese.example/", SCOPE)).toBe(SCOPE);
  });
  it("kaputte oder fehlende Adresse fällt auf den Scope zurück", () => {
    expect(l.zielUrl(undefined, SCOPE)).toBe(SCOPE);
    expect(l.zielUrl("http://", SCOPE)).toBe(SCOPE);
  });
});

describe("waehleFenster", () => {
  const f = (/** @type {string} */ url) => ({ url });
  it("ignoriert Fenster außerhalb des Scopes", () => {
    expect(l.waehleFenster([f("https://probe.example/andere/")], SCOPE + "x", SCOPE)).toBeNull();
  });
  it("nimmt das Fenster mit genau dem Ziel", () => {
    const a = f(SCOPE);
    const b = f(`${SCOPE}x`);
    expect(l.waehleFenster([a, b], `${SCOPE}x`, SCOPE)).toBe(b);
  });
  it("sonst das erste Fenster im Scope", () => {
    const a = f("https://probe.example/andere/");
    const b = f(SCOPE);
    expect(l.waehleFenster([a, b], `${SCOPE}x`, SCOPE)).toBe(b);
  });
});

describe("leseNutzlast", () => {
  it("liest gültiges JSON", () => {
    expect(l.leseNutzlast({ json: () => ({ titel: "A", text: "B", url: "/x" }) })).toEqual({
      titel: "A",
      text: "B",
      url: "/x",
    });
  });
  it("kaputte oder fehlende Nutzlast: Ersatztitel", () => {
    const kaputt = {
      json: () => {
        throw new Error("kein JSON");
      },
    };
    expect(l.leseNutzlast(kaputt).titel).toBe("Erinnerung");
    expect(l.leseNutzlast(undefined).titel).toBe("Erinnerung");
    expect(l.leseNutzlast({ json: () => ({ titel: "", text: "x" }) }).titel).toBe("Erinnerung");
    expect(l.leseNutzlast({ json: () => null }).titel).toBe("Erinnerung");
  });
});
