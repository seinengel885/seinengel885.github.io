import { describe, expect, it } from "vitest";
import { loeschenGegen, verdichten, zusammenfuehren } from "./abgleich.js";

const regeln = { sicher: { erledigt: false }, harmlos: ["reihenfolge"] };
const basis = { id: "z1", geaendert_am: "2026-01-01T10:00:00Z", erledigt: false, titel: "A", reihenfolge: 1 };
const mitServer = (/** @type {object} */ w) => ({ ...basis, geaendert_am: "2026-01-01T12:00:00Z", ...w });

describe("zusammenfuehren", () => {
  it("nur lokal geaendert", () => {
    expect(zusammenfuehren(basis, { titel: "B" }, basis, [], "2026-01-01T11:00:00Z", regeln)).toEqual({
      aktion: "schreiben",
      werte: { titel: "B" },
    });
  });

  it("nur server geaendert", () => {
    const server = mitServer({ reihenfolge: 7 });
    const r = zusammenfuehren(basis, { titel: "B" }, server, [], "2026-01-01T11:00:00Z", regeln);
    expect(r).toEqual({ aktion: "schreiben", werte: { titel: "B" } });
  });

  it("gleich geaendert", () => {
    const server = mitServer({ erledigt: true });
    expect(zusammenfuehren(basis, { erledigt: true }, server, [], "2026-01-01T13:00:00Z", regeln)).toEqual({
      aktion: "nichts",
    });
  });

  it("haken widerspruch", () => {
    const server = mitServer({ erledigt: false });
    const r = zusammenfuehren(
      basis,
      { erledigt: true },
      server,
      [{ ...basis, erledigt: true }],
      "2026-01-01T13:00:00Z",
      regeln,
    );
    expect(r.aktion === "nichts" || (r.aktion === "schreiben" && /** @type {any} */ (r.werte).erledigt === false)).toBe(
      true,
    );
    expect(zusammenfuehren(basis, { erledigt: true }, basis, [], "2026-01-01T13:00:00Z", regeln)).toEqual({
      aktion: "schreiben",
      werte: { erledigt: true },
    });
  });

  it("haken entfernt gegen gesetzt", () => {
    const b = { ...basis, erledigt: true };
    const server = { ...b, geaendert_am: "2026-01-01T12:00:00Z" };
    const r = zusammenfuehren(
      b,
      { erledigt: false },
      server,
      [{ ...b, erledigt: false }],
      "2026-01-01T13:00:00Z",
      regeln,
    );
    expect(r).toEqual({ aktion: "schreiben", werte: { erledigt: false } });
  });

  it("text letzte aenderung", () => {
    const server = mitServer({ titel: "S" });
    expect(zusammenfuehren(basis, { titel: "L" }, server, [], "2026-01-01T13:00:00Z", regeln)).toEqual({
      aktion: "schreiben",
      werte: { titel: "L" },
    });
    expect(zusammenfuehren(basis, { titel: "L" }, server, [], "2026-01-01T11:00:00Z", regeln)).toEqual({
      aktion: "nichts",
    });
  });

  it("vergleicht Zeiten als Zeitpunkte, nicht als Text", () => {
    const server = mitServer({ titel: "S", geaendert_am: "2026-01-01T10:00:00.123456+00:00" });
    // Textvergleich ("Z" > ".") ließe lokal gewinnen, obwohl lokal früher ist.
    expect(zusammenfuehren(basis, { titel: "L" }, server, [], "2026-01-01T10:00:00Z", regeln)).toEqual({
      aktion: "nichts",
    });
    expect(zusammenfuehren(basis, { titel: "L" }, server, [], "2026-01-01T10:00:00.500Z", regeln)).toEqual({
      aktion: "schreiben",
      werte: { titel: "L" },
    });
  });

  it("anlegen uebernimmt keine alten Metafelder", () => {
    const b = { ...basis, geaendert_von: "a" };
    const r = zusammenfuehren(b, { erledigt: false }, null, [], "t", regeln);
    expect(r).toEqual({ aktion: "anlegen", werte: { id: "z1", erledigt: false, titel: "A", reihenfolge: 1 } });
  });

  it("server geloescht, lokal widerspricht", () => {
    expect(zusammenfuehren(basis, { erledigt: false }, null, [], "2026-01-01T13:00:00Z", regeln)).toEqual({
      aktion: "anlegen",
      werte: { id: "z1", titel: "A", reihenfolge: 1, erledigt: false },
    });
  });

  it("server geloescht, lokal gleichgerichtet", () => {
    expect(zusammenfuehren(basis, { erledigt: true }, null, [], "t", regeln)).toEqual({ aktion: "nichts" });
    expect(zusammenfuehren(basis, { reihenfolge: 5 }, null, [], "t", regeln)).toEqual({ aktion: "nichts" });
  });
});

describe("loeschenGegen", () => {
  it("ignoriert Metafelder wie geaendert_von", () => {
    const server = mitServer({ erledigt: true, geaendert_von: "anderes-geraet" });
    expect(loeschenGegen({ ...basis, geaendert_von: "a" }, server, regeln)).toEqual({ aktion: "loeschen" });
  });

  it("loescht gegen unveraenderten oder harmlosen Server", () => {
    expect(loeschenGegen(basis, basis, regeln)).toEqual({ aktion: "loeschen" });
    expect(loeschenGegen(basis, mitServer({ erledigt: true, reihenfolge: 3 }), regeln)).toEqual({ aktion: "loeschen" });
  });

  it("behaelt bei widersprechender Aenderung", () => {
    const b = { ...basis, erledigt: true };
    expect(loeschenGegen(b, { ...b, erledigt: false }, regeln)).toEqual({ aktion: "behalten" });
    expect(loeschenGegen(basis, mitServer({ titel: "X" }), regeln)).toEqual({ aktion: "behalten" });
  });

  it("nichts, wenn schon geloescht", () => {
    expect(loeschenGegen(basis, null, regeln)).toEqual({ aktion: "nichts" });
  });
});

describe("verdichten", () => {
  const a = (
    /** @type {any} */ art,
    /** @type {any} */ werte,
    /** @type {any} */ zeit,
    /** @type {any} */ b = null,
  ) => ({
    art,
    id: "x",
    werte,
    basis: b,
    zeit,
  });

  it("anlegen + aendern -> anlegen mit allen Werten", () => {
    expect(verdichten([a("anlegen", { t: 1, u: 1 }, "1"), a("aendern", { u: 2 }, "2", basis)])).toEqual([
      a("anlegen", { t: 1, u: 2 }, "2"),
    ]);
  });

  it("anlegen + loeschen -> nichts", () => {
    expect(verdichten([a("anlegen", { t: 1 }, "1"), a("loeschen", undefined, "2", basis)])).toEqual([]);
  });

  it("aendern + aendern -> erste Basis, letzte Werte und Zeit", () => {
    const b2 = { ...basis, titel: "Z" };
    expect(verdichten([a("aendern", { t: 1 }, "1", basis), a("aendern", { t: 2 }, "2", b2)])).toEqual([
      a("aendern", { t: 2 }, "2", basis),
    ]);
  });

  it("aendern + loeschen -> loeschen mit erster Basis", () => {
    const r = verdichten([a("aendern", { t: 1 }, "1", basis), a("loeschen", undefined, "2", { ...basis, titel: "Z" })]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ art: "loeschen", id: "x", basis, zeit: "2" });
  });

  it("trennt Auftraege verschiedener ids", () => {
    const r = verdichten([a("aendern", { t: 1 }, "1", basis), { ...a("aendern", { t: 1 }, "2", basis), id: "y" }]);
    expect(r.map((x) => x.id)).toEqual(["x", "y"]);
  });
});
