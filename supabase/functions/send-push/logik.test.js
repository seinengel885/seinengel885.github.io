import { describe, expect, it, vi } from "vitest";
import { verarbeite } from "./logik.js";

/** @param {string} id */
const mitteilung = (id) => ({ id, empfaenger: `e-${id}`, titel: "Probe", text: "Text", ziel_url: "/probe/" });
/** @param {string} id */
const abo = (id) => ({ id, endpoint: `https://push.example/${id}`, p256dh: "k", auth_schluessel: "a" });

/** @param {Record<string, any>} teil */
function deps(teil = {}) {
  return {
    holeFaellige: vi.fn(async () => [mitteilung("m1")]),
    holeAbos: vi.fn(async () => [abo("a1"), abo("a2")]),
    sende: vi.fn(async (/** @type {any} */ _a, /** @type {string} */ _n) => ({ status: 201 })),
    markiere: vi.fn(async () => {}),
    loescheAbo: vi.fn(async () => {}),
    ...teil,
  };
}

describe("verarbeite", () => {
  it("sendet an alle Abos und markiert ohne Fehler", async () => {
    const d = deps();
    expect(await verarbeite(d)).toEqual({ gesendet: 1, fehler: 0 });
    expect(d.sende).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(d.sende.mock.calls[0]?.[1]))).toEqual({ titel: "Probe", text: "Text", url: "/probe/" });
    expect(d.markiere).toHaveBeenCalledWith("m1", null);
  });

  it("löscht abgelaufene Abos (410), markiert trotzdem ohne Fehler wenn ein anderes ging", async () => {
    const d = deps({ sende: vi.fn(async (a) => ({ status: a.id === "a1" ? 410 : 201 })) });
    await verarbeite(d);
    expect(d.loescheAbo).toHaveBeenCalledWith("a1");
    expect(d.markiere).toHaveBeenCalledWith("m1", null);
  });

  it("404 gilt als abgelaufen; ohne gültiges Abo Fehler", async () => {
    const d = deps({ sende: vi.fn(async () => ({ status: 404 })) });
    expect(await verarbeite(d)).toEqual({ gesendet: 0, fehler: 1 });
    expect(d.loescheAbo).toHaveBeenCalledTimes(2);
    expect(d.markiere).toHaveBeenCalledWith("m1", "kein gültiges Abo");
  });

  it("ohne Abo: Fehler 'kein Abo', kein Senden", async () => {
    const d = deps({ holeAbos: vi.fn(async () => []) });
    await verarbeite(d);
    expect(d.sende).not.toHaveBeenCalled();
    expect(d.markiere).toHaveBeenCalledWith("m1", "kein Abo");
  });

  it("Netzfehler bei einem Abo: das andere Abo bekommt die Mitteilung trotzdem", async () => {
    const d = deps({
      sende: vi.fn(async (a) => {
        if (a.id === "a1") throw new Error("Netz weg");
        return { status: 201 };
      }),
    });
    expect(await verarbeite(d)).toEqual({ gesendet: 1, fehler: 0 });
    expect(d.sende).toHaveBeenCalledTimes(2);
    expect(d.markiere).toHaveBeenCalledWith("m1", null);
  });

  it("Netzfehler wird markiert, nächste Mitteilung läuft weiter", async () => {
    const d = deps({
      holeFaellige: vi.fn(async () => [mitteilung("m1"), mitteilung("m2")]),
      sende: vi.fn(async (a, n) => {
        if (n.includes("m1")) throw new Error("Netz weg");
        return { status: 201 };
      }),
      holeAbos: vi.fn(async (e) => (e === "e-m1" ? [abo("a1")] : [abo("a2")])),
    });
    d.holeFaellige = vi.fn(async () => [{ ...mitteilung("m1"), titel: "m1" }, mitteilung("m2")]);
    expect(await verarbeite(d)).toEqual({ gesendet: 1, fehler: 1 });
    expect(d.markiere).toHaveBeenCalledWith("m1", "Netz weg");
    expect(d.markiere).toHaveBeenCalledWith("m2", null);
  });
});
