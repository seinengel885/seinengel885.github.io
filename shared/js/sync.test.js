// @vitest-environment happy-dom
import "fake-indexeddb/auto";
import { expect, test, vi } from "vitest";
import { oeffneLokal } from "./lokal.js";
import { abgleichen, beiNetz, istNetzfehler, sortiere, ueberlagern, wartend } from "./sync.js";

const zeit = "2026-01-01T10:00:00Z";

test("beiNetz ruft beim Start, wenn das Netz zurückkommt und beim Sichtbarwerden", () => {
  const cb = vi.fn();
  const ende = beiNetz(cb);
  expect(cb).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event("online"));
  expect(cb).toHaveBeenCalledTimes(2);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(cb).toHaveBeenCalledTimes(3);
  ende();
  window.dispatchEvent(new Event("online"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(cb).toHaveBeenCalledTimes(3);
});

test("wartend zählt alle offenen Aufträge", async () => {
  const lokal = await oeffneLokal("sync-wartend");
  expect(await wartend(lokal)).toBe(0);
  await lokal.einreihen("a", { art: "loeschen", id: "1", zeit });
  await lokal.einreihen("b", { art: "loeschen", id: "2", zeit });
  expect(await wartend(lokal)).toBe(2);
});

test("ueberlagern legt offene Aufträge über den Serverstand", () => {
  const server = [
    { id: "1", titel: "a" },
    { id: "2", titel: "b" },
  ];
  const offen = [
    { art: /** @type {const} */ ("aendern"), id: "1", werte: { titel: "x" }, zeit },
    { art: /** @type {const} */ ("loeschen"), id: "2", zeit },
    { art: /** @type {const} */ ("anlegen"), id: "3", werte: { id: "3", titel: "c" }, zeit },
    { art: /** @type {const} */ ("aendern"), id: "9", werte: { titel: "fehlt" }, zeit },
  ];
  expect(ueberlagern(server, offen)).toEqual([
    { id: "1", titel: "x" },
    { id: "3", titel: "c" },
  ]);
});

test("sortiere ordnet aufsteigend, leere Werte zuletzt", () => {
  const z = [{ id: "a", r: 2 }, { id: "b" }, { id: "c", r: 1 }];
  expect(sortiere(z, "r").map((x) => x.id)).toEqual(["c", "a", "b"]);
});

test("istNetzfehler unterscheidet Netz von endgültiger Ablehnung", () => {
  expect(istNetzfehler(new TypeError("Failed to fetch"))).toBe(true);
  expect(istNetzfehler({ code: "", message: "TypeError: Failed to fetch" })).toBe(true);
  expect(istNetzfehler({ code: "PGRST301", message: "JWT expired" })).toBe(true);
  expect(istNetzfehler({ code: "42501", message: "verboten" })).toBe(false);
});

test("abgleichen lässt Aufträge unbekannter Tabellen (noch ohne Regeln) liegen", async () => {
  const lokal = await oeffneLokal("sync-ohne-regeln");
  await lokal.einreihen("fremd", { art: "aendern", id: "1", werte: { erledigt: true }, zeit });
  const sb = { from: vi.fn() };
  expect(await abgleichen(sb, lokal, new Map())).toEqual({ uebertragen: 0, verworfen: 0 });
  expect(sb.from).not.toHaveBeenCalled();
  expect(await wartend(lokal)).toBe(1);
});

test("hängender Eintrag ohne Fehlercode blockiert die übrigen nicht und fällt nach 5 Versuchen weg", async () => {
  const lokal = await oeffneLokal("sync-gift");
  await lokal.einreihen("t", { art: "anlegen", id: "1", werte: { id: "1" }, zeit });
  await lokal.einreihen("t", { art: "anlegen", id: "2", werte: { id: "2" }, zeit });
  const sb = {
    from: () => ({
      upsert: async (/** @type {any} */ w) =>
        w.id === "1" ? { error: { code: "", message: "Bad Gateway" } } : { data: null, error: null },
    }),
  };
  const regeln = new Map([["t", {}]]);
  expect(await abgleichen(sb, lokal, regeln)).toEqual({ uebertragen: 1, verworfen: 0 });
  for (let i = 0; i < 3; i++) await abgleichen(sb, lokal, regeln);
  expect(await wartend(lokal)).toBe(1);
  expect(await abgleichen(sb, lokal, regeln)).toEqual({ uebertragen: 0, verworfen: 1 });
  expect(await wartend(lokal)).toBe(0);
});

test("Verbindungsfehler bei angeblich vorhandenem Netz verwerfen nie", async () => {
  const lokal = await oeffneLokal("sync-wackel");
  await lokal.einreihen("t", { art: "anlegen", id: "1", werte: { id: "1" }, zeit });
  const sb = { from: () => ({ upsert: async () => ({ error: { code: "", message: "TypeError: Load failed" } }) }) };
  for (let i = 0; i < 8; i++) await abgleichen(sb, lokal, new Map([["t", {}]]));
  expect(await wartend(lokal)).toBe(1);
});
