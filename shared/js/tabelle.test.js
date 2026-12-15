// @vitest-environment happy-dom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { oeffneLokal } from "./lokal.js";
import { abgleichen, wartend } from "./sync.js";
import { tabelle } from "./tabelle.js";

/** @typedef {{ tabelle: string, art: string, werte?: any, filter: Record<string, any> }} Ruf */
/** @type {{ rufe: Ruf[], laden: ((d: any) => void)[], statusRufe: ((s: string) => void)[], kanaele: number, entfernt: number, wechsel: (() => void)[] }} */
let fake;
/** Serverzeilen der Probetabelle. @type {Map<string, any>} */
let server;
/** Antwort des Fake-Servers je Aufruf; Tests ersetzen sie. @type {(r: Ruf) => any} */
let antwort;
/** @type {import("./lokal.js").Lokal} */
let lokal;
let name = "";
let zaehler = 0;
let marke = 0;
const neueMarke = () => new Date(Date.UTC(2026, 0, 1, 0, 0, ++marke)).toISOString();
const ruhe = () => new Promise((r) => setTimeout(r, 30));

/** Kleiner Server: Liste, Zeile holen, upsert, bedingtes update/delete; Verlauf leer. */
function normal(/** @type {Ruf} */ r) {
  const alt = server.get(r.filter.id);
  const passt = alt && alt.geaendert_am === r.filter.geaendert_am;
  if (r.tabelle === "kern_verlauf") return { data: [], error: null };
  if (r.art === "upsert") {
    server.set(r.werte.id, { ...r.werte, geaendert_am: neueMarke() });
    return { error: null };
  }
  if (r.art === "update" && passt) server.set(alt.id, { ...alt, ...r.werte, geaendert_am: neueMarke() });
  if (r.art === "delete" && passt) server.delete(alt.id);
  if (r.art !== "select") return { data: passt ? [{ id: alt.id }] : [], error: null };
  return { data: "id" in r.filter ? (alt ?? null) : [...server.values()], error: null };
}
/** Listen-Abfragen bleiben offen, bis der Test sie über `fake.laden` erfüllt. */
const halten = (/** @type {Ruf} */ r) =>
  r.art === "select" && !("id" in r.filter) ? new Promise((ok) => fake.laden.push(ok)) : normal(r);
const offline = () => {
  throw new TypeError("Failed to fetch");
};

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
const sb = {
  from(/** @type {string} */ tabelle) {
    /** @type {Ruf} */
    const ruf = { tabelle, art: "select", filter: {} };
    const ergebnis = Promise.resolve().then(() => {
      fake.rufe.push(ruf);
      return antwort(ruf);
    });
    const setze = (/** @type {Partial<Ruf>} */ w) => {
      Object.assign(ruf, w);
      return kette;
    };
    /** @type {any} */
    const kette = Object.assign(ergebnis, {
      select: () => kette,
      order: () => kette,
      maybeSingle: () => kette,
      eq: (/** @type {string} */ k, /** @type {any} */ v) => setze({ filter: { ...ruf.filter, [k]: v } }),
      gt: (/** @type {string} */ k, /** @type {any} */ v) => setze({ filter: { ...ruf.filter, [`${k}>`]: v } }),
      upsert: (/** @type {any} */ werte) => setze({ art: "upsert", werte }),
      update: (/** @type {any} */ werte) => setze({ art: "update", werte }),
      delete: () => setze({ art: "delete" }),
    });
    return kette;
  },
  channel: () => {
    fake.kanaele++;
    return kanal;
  },
  removeChannel: () => {
    fake.entfernt++;
  },
};
const neu = () => tabelle(name, { lokal });

beforeEach(async () => {
  fake = { rufe: [], laden: [], statusRufe: [], kanaele: 0, entfernt: 0, wechsel: [] };
  server = new Map();
  antwort = normal;
  name = `probe_${zaehler++}`;
  lokal = await oeffneLokal(name);
  vi.stubGlobal("supabase", { createClient: () => sb });
  window.BACKEND_CONFIG = { url: "x", key: "y", bucket: "b" };
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("nur das Ergebnis des jüngsten Ladens wird geliefert und lokal gemerkt", async () => {
  antwort = halten;
  const cb = vi.fn();
  neu().abo(cb);
  await ruhe();
  fake.wechsel[0]?.();
  await ruhe();
  expect(fake.laden).toHaveLength(2);
  fake.laden[1]?.({ data: [{ id: "neu" }], error: null });
  await ruhe();
  fake.laden[0]?.({ data: [{ id: "alt" }], error: null });
  await ruhe();
  expect(cb).toHaveBeenLastCalledWith([{ id: "neu" }]);
  expect(cb).not.toHaveBeenCalledWith([{ id: "alt" }]);
  expect(await lokal.zeilen(name)).toEqual([{ id: "neu" }]);
});

test("Ladefehler wird mit klarer Meldung protokolliert", async () => {
  const fehler = vi.spyOn(console, "error").mockImplementation(() => {});
  antwort = halten;
  neu().abo(() => {});
  await ruhe();
  fake.laden[0]?.({ data: null, error: { code: "42501", message: "RLS" } });
  await ruhe();
  expect(fehler.mock.calls[0]?.[0]).toContain(name);
});

test("Abo-Fehler wird protokolliert und beim nächsten Sichtbarwerden neu verbunden", () => {
  const fehler = vi.spyOn(console, "error").mockImplementation(() => {});
  neu().abo(() => {});
  expect(fake.kanaele).toBe(1);
  fake.statusRufe[0]?.("CHANNEL_ERROR");
  expect(fehler.mock.calls[0]?.[0]).toContain(name);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(fake.kanaele).toBe(2);
  expect(fake.entfernt).toBe(1);
});

test("ohne Fehler bleibt der Kanal beim Sichtbarwerden bestehen", () => {
  neu().abo(() => {});
  fake.statusRufe[0]?.("SUBSCRIBED");
  document.dispatchEvent(new Event("visibilitychange"));
  expect(fake.kanaele).toBe(1);
});

test("nach Beenden kommt nichts mehr", async () => {
  const cb = vi.fn();
  const ende = neu().abo(cb);
  ende();
  await ruhe();
  expect(cb).not.toHaveBeenCalled();
});

test("anlegen, ändern und löschen erscheinen sofort und nach dem Abgleich mit Serverstand", async () => {
  const cb = vi.fn();
  const t = neu();
  t.abo(cb);
  await ruhe();
  const z = await t.anlegen({ titel: "a" });
  await ruhe();
  expect(server.get(z.id)?.titel).toBe("a");
  expect(cb).toHaveBeenLastCalledWith([{ ...z, geaendert_am: server.get(z.id)?.geaendert_am }]);
  await t.aendern(z.id, { titel: "b" });
  await ruhe();
  expect(server.get(z.id)?.titel).toBe("b");
  await t.loeschen(z.id);
  await ruhe();
  expect(server.size).toBe(0);
  expect(cb).toHaveBeenLastCalledWith([]);
});

test("nach Beenden des Abos lädt ein Schreibzugriff nicht mehr neu", async () => {
  const t = neu();
  const ende = t.abo(() => {});
  await ruhe();
  ende();
  const listen = () => fake.rufe.filter((r) => r.art === "select" && !("id" in r.filter)).length;
  const vorher = listen();
  await t.anlegen({ titel: "a" });
  await ruhe();
  expect(listen()).toBe(vorher);
});

test("offline anlegen sofort sichtbar", async () => {
  antwort = offline;
  const cb = vi.fn();
  const t = neu();
  t.abo(cb);
  await ruhe();
  const z = await t.anlegen({ titel: "a" });
  await ruhe();
  expect(z).toMatchObject({ titel: "a", id: expect.any(String), erstellt_am: expect.any(String) });
  expect(cb).toHaveBeenLastCalledWith([z]);
  expect(await wartend(lokal)).toBe(1);
});

test("wieder online uebertraegt", async () => {
  antwort = offline;
  const z = await neu().anlegen({ titel: "a" });
  await ruhe();
  antwort = normal;
  fake.rufe = [];
  expect(await abgleichen(sb, lokal, new Map([[name, {}]]))).toEqual({ uebertragen: 1, verworfen: 0 });
  expect(fake.rufe).toContainEqual(expect.objectContaining({ art: "upsert", werte: z }));
  expect(server.get(z.id)?.titel).toBe("a");
  expect(await wartend(lokal)).toBe(0);
});

test("anlegen dann loeschen offline", async () => {
  antwort = offline;
  const t = neu();
  const z = await t.anlegen({ titel: "a" });
  await t.loeschen(z.id);
  await ruhe();
  antwort = normal;
  fake.rufe = [];
  expect(await abgleichen(sb, lokal, new Map([[name, {}]]))).toEqual({ uebertragen: 0, verworfen: 0 });
  expect(fake.rufe).toEqual([]);
  expect(await lokal.zeilen(name)).toEqual([]);
  expect(await wartend(lokal)).toBe(0);
});

/** Legt eine bekannte Zeile an und ändert sie offline. */
async function offlineGeaendert() {
  const basis = { id: "z1", erstellt_am: "2026-01-01T00:00:00.000Z", geaendert_am: neueMarke(), titel: "a", menge: 1 };
  server.set("z1", basis);
  await lokal.setzeZeile(name, basis);
  antwort = offline;
  await neu().aendern("z1", { titel: "b" });
  await ruhe();
  fake.rufe = [];
  return basis;
}

test("bedingtes update verloren", async () => {
  const basis = await offlineGeaendert();
  const zweite = neueMarke();
  antwort = (r) => {
    if (r.art !== "update" || server.get("z1").geaendert_am === zweite) return normal(r);
    server.set("z1", { ...basis, menge: 2, geaendert_am: zweite });
    return { data: [], error: null };
  };
  expect(await abgleichen(sb, lokal, new Map([[name, {}]]))).toEqual({ uebertragen: 1, verworfen: 0 });
  const updates = fake.rufe.filter((r) => r.art === "update");
  expect(updates.map((u) => u.filter.geaendert_am)).toEqual([basis.geaendert_am, zweite]);
  expect(server.get("z1")).toMatchObject({ titel: "b", menge: 2 });
  expect(fake.rufe).toContainEqual(
    expect.objectContaining({
      tabelle: "kern_verlauf",
      filter: { tabelle: name, zeilen_id: "z1", "erstellt_am>": basis.geaendert_am },
    }),
  );
});

test("dauerhafter fehler", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await offlineGeaendert();
  antwort = (r) => (r.art === "update" ? { data: null, error: { code: "42501", message: "verboten" } } : normal(r));
  expect(await abgleichen(sb, lokal, new Map([[name, {}]]))).toEqual({ uebertragen: 0, verworfen: 1 });
  expect(await wartend(lokal)).toBe(0);
});
