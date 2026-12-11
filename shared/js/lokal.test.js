import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { oeffneLokal } from "./lokal.js";

const z = (/** @type {string} */ id, /** @type {object} */ rest = {}) => ({
  id,
  geaendert_am: "2026-01-01T10:00:00Z",
  ...rest,
});
const auftrag = (/** @type {string} */ id) => ({
  art: /** @type {const} */ ("aendern"),
  id,
  werte: { titel: id },
  zeit: "2026-01-01T11:00:00Z",
});

let zaehler = 0;
/** @type {import("./lokal.js").Lokal} */
let lokal;
let name = "";
beforeEach(async () => {
  name = `t${zaehler++}`;
  lokal = await oeffneLokal(name);
});

describe("Zeilen", () => {
  it("trennt Tabellen", async () => {
    await lokal.setzeZeile("a", z("1"));
    await lokal.setzeZeile("b", z("1", { titel: "x" }));
    expect(await lokal.zeilen("a")).toEqual([z("1")]);
    expect(await lokal.zeilen("b")).toEqual([z("1", { titel: "x" })]);
    expect(await lokal.zeilen("c")).toEqual([]);
  });

  it("setzeZeilen ersetzt alle der Tabelle, andere bleiben", async () => {
    await lokal.setzeZeilen("a", [z("1"), z("2")]);
    await lokal.setzeZeile("b", z("9"));
    await lokal.setzeZeilen("a", [z("3")]);
    expect(await lokal.zeilen("a")).toEqual([z("3")]);
    expect(await lokal.zeilen("b")).toEqual([z("9")]);
  });

  it("entferneZeile entfernt nur diese", async () => {
    await lokal.setzeZeilen("a", [z("1"), z("2")]);
    await lokal.entferneZeile("a", "1");
    expect(await lokal.zeilen("a")).toEqual([z("2")]);
  });
});

describe("Warteschlange", () => {
  it("behält die Reihenfolge und ergänzt nr und tabelle", async () => {
    await lokal.einreihen("a", auftrag("1"));
    await lokal.einreihen("b", auftrag("2"));
    await lokal.einreihen("a", auftrag("3"));
    const alle = await lokal.warteschlange();
    expect(alle.map((x) => x.id)).toEqual(["1", "2", "3"]);
    expect(alle.map((x) => x.tabelle)).toEqual(["a", "b", "a"]);
    expect(alle[0].nr).toBeLessThan(alle[1].nr);
    expect((await lokal.warteschlange("a")).map((x) => x.id)).toEqual(["1", "3"]);
  });

  it("erledigt entfernt nur genannte", async () => {
    await lokal.einreihen("a", auftrag("1"));
    await lokal.einreihen("a", auftrag("2"));
    await lokal.einreihen("a", auftrag("3"));
    const [erster, , dritter] = await lokal.warteschlange();
    await lokal.erledigt([erster.nr, dritter.nr]);
    expect((await lokal.warteschlange()).map((x) => x.id)).toEqual(["2"]);
  });
});

describe("Lebensdauer", () => {
  it("leeren leert beides", async () => {
    await lokal.setzeZeile("a", z("1"));
    await lokal.einreihen("a", auftrag("1"));
    await lokal.leeren();
    expect(await lokal.zeilen("a")).toEqual([]);
    expect(await lokal.warteschlange()).toEqual([]);
  });

  it("zweites Öffnen sieht die Daten", async () => {
    await lokal.setzeZeile("a", z("1"));
    await lokal.einreihen("a", auftrag("1"));
    const zweites = await oeffneLokal(name);
    expect(await zweites.zeilen("a")).toEqual([z("1")]);
    expect((await zweites.warteschlange()).length).toBe(1);
  });
});
