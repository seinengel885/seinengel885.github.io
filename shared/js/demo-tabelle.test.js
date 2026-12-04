// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { demoTabelle } from "./demo-tabelle.js";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

test("anlegen vergibt id und erstellt_am", async () => {
  const t = demoTabelle("probe", []);
  const z = await t.anlegen({ titel: "A" });
  expect(z.id).toBeTruthy();
  expect(z.erstellt_am).toBeTruthy();
  expect(await t.liste()).toHaveLength(1);
});

test("abo ruft sofort und nach jeder Änderung", async () => {
  const t = demoTabelle("probe", [{ id: "1", erstellt_am: "2026-01-01T00:00:00Z" }]);
  const cb = vi.fn();
  t.abo(cb);
  expect(cb).toHaveBeenCalledTimes(1);
  const z = await t.anlegen({ titel: "B" });
  expect(cb).toHaveBeenCalledTimes(2);
  await t.aendern(z.id, { titel: "C" });
  expect(cb).toHaveBeenCalledTimes(3);
  expect(cb.mock.lastCall?.[0].find((/** @type {any} */ x) => x.id === z.id).titel).toBe("C");
  await t.loeschen(z.id);
  expect(cb).toHaveBeenCalledTimes(4);
  expect(cb.mock.lastCall?.[0]).toHaveLength(1);
});

test("loeschen entfernt", async () => {
  const t = demoTabelle("probe", []);
  const z = await t.anlegen({});
  await t.loeschen(z.id);
  expect(await t.liste()).toEqual([]);
});

test("Rückgabe von abo beendet Rückrufe", async () => {
  const t = demoTabelle("probe", []);
  const cb = vi.fn();
  const ende = t.abo(cb);
  ende();
  await t.anlegen({});
  expect(cb).toHaveBeenCalledTimes(1);
});

test("kaputter localStorage: läuft trotzdem", async () => {
  vi.spyOn(globalThis, "localStorage", "get").mockImplementation(() => {
    throw new Error("gesperrt");
  });
  const t = demoTabelle("probe", [{ id: "1", erstellt_am: "x" }]);
  await t.anlegen({ titel: "A" });
  expect(await t.liste()).toHaveLength(2);
});

test("gemerkter Stand gilt bei gleichen Startdaten, bei geänderten gilt der neue Start", async () => {
  const start = [{ id: "1", erstellt_am: "x" }];
  await demoTabelle("probe", start).anlegen({ titel: "A" });
  expect(await demoTabelle("probe", start).liste()).toHaveLength(2);
  const neu = [{ id: "2", erstellt_am: "y" }];
  expect(await demoTabelle("probe", neu).liste()).toEqual(neu);
});
