// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { tabelle } from "./tabelle.js";

/** @type {{ laden: ((d: any) => void)[], statusRufe: ((s: string) => void)[], kanaele: number, entfernt: number, wechsel: (() => void)[] }} */
let fake;

beforeEach(() => {
  fake = { laden: [], statusRufe: [], kanaele: 0, entfernt: 0, wechsel: [] };
  const kanal = {
    on(/** @type {string} */ _a, /** @type {any} */ _b, /** @type {() => void} */ cb) {
      fake.wechsel.push(cb);
      return kanal;
    },
    subscribe(/** @type {(s: string) => void} */ cb) {
      fake.statusRufe.push(cb);
      return kanal;
    },
  };
  const abfrage = {
    select: () => abfrage,
    order: () =>
      new Promise((fertig) => {
        fake.laden.push(fertig);
      }),
    insert: () => abfrage,
    update: () => abfrage,
    delete: () => abfrage,
    eq: () => abfrage,
    single: () => Promise.resolve({ data: { id: "n" }, error: null }),
  };
  const sb = {
    from: () => abfrage,
    channel: () => {
      fake.kanaele++;
      return kanal;
    },
    removeChannel: () => {
      fake.entfernt++;
    },
  };
  vi.stubGlobal("supabase", { createClient: () => sb });
  window.BACKEND_CONFIG = { url: "x", key: "y", bucket: "b" };
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("nur das Ergebnis des jüngsten Ladens wird geliefert", async () => {
  const cb = vi.fn();
  tabelle("probe_a").abo(cb);
  fake.wechsel[0]?.();
  expect(fake.laden).toHaveLength(2);
  fake.laden[1]?.({ data: [{ id: "neu" }], error: null });
  await Promise.resolve();
  fake.laden[0]?.({ data: [{ id: "alt" }], error: null });
  await new Promise((r) => setTimeout(r));
  expect(cb).toHaveBeenCalledTimes(1);
  expect(cb).toHaveBeenCalledWith([{ id: "neu" }]);
});

test("Ladefehler wird mit klarer Meldung protokolliert", async () => {
  const fehler = vi.spyOn(console, "error").mockImplementation(() => {});
  tabelle("probe_b").abo(() => {});
  fake.laden[0]?.({ data: null, error: new Error("RLS") });
  await new Promise((r) => setTimeout(r));
  expect(fehler.mock.calls[0]?.[0]).toContain("probe_b");
});

test("Abo-Fehler wird protokolliert und beim nächsten Sichtbarwerden neu verbunden", () => {
  const fehler = vi.spyOn(console, "error").mockImplementation(() => {});
  tabelle("probe_c").abo(() => {});
  expect(fake.kanaele).toBe(1);
  fake.statusRufe[0]?.("CHANNEL_ERROR");
  expect(fehler.mock.calls[0]?.[0]).toContain("probe_c");
  document.dispatchEvent(new Event("visibilitychange"));
  expect(fake.kanaele).toBe(2);
  expect(fake.entfernt).toBe(1);
});

test("ohne Fehler bleibt der Kanal beim Sichtbarwerden bestehen", () => {
  tabelle("probe_d").abo(() => {});
  fake.statusRufe[0]?.("SUBSCRIBED");
  document.dispatchEvent(new Event("visibilitychange"));
  expect(fake.kanaele).toBe(1);
});

test("nach Beenden kommt nichts mehr", async () => {
  const cb = vi.fn();
  const ende = tabelle("probe_e").abo(cb);
  ende();
  fake.laden[0]?.({ data: [], error: null });
  await new Promise((r) => setTimeout(r));
  expect(cb).not.toHaveBeenCalled();
});

test("anlegen, ändern und löschen lassen laufende Abos neu laden (auch ohne Echtzeit)", async () => {
  const cb = vi.fn();
  const t = tabelle("probe_f");
  t.abo(cb);
  fake.laden[0]?.({ data: [], error: null });
  await new Promise((r) => setTimeout(r));
  expect(fake.laden).toHaveLength(1);
  await t.anlegen({ titel: "a" });
  expect(fake.laden).toHaveLength(2);
  await t.aendern("n", { titel: "b" });
  expect(fake.laden).toHaveLength(3);
  fake.laden[2]?.({ data: [{ id: "n" }], error: null });
  await new Promise((r) => setTimeout(r));
  expect(cb).toHaveBeenLastCalledWith([{ id: "n" }]);
});

test("löschen lädt ebenfalls neu; nach Beenden des Abos nicht mehr", async () => {
  const t = tabelle("probe_g");
  const ende = t.abo(() => {});
  await t.loeschen("n");
  expect(fake.laden).toHaveLength(2);
  ende();
  await t.loeschen("n");
  expect(fake.laden).toHaveLength(2);
});
