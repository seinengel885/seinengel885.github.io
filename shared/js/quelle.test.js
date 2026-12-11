// @vitest-environment happy-dom
import "fake-indexeddb/auto";
import { afterEach, expect, test, vi } from "vitest";
import { oeffneLokal } from "./lokal.js";
import { oeffneQuelle } from "./quelle.js";
import { client } from "./supabase.js";
import { toast } from "./toast.js";

vi.mock("./toast.js", () => ({ toast: vi.fn() }));

afterEach(() => {
  globalThis.DEMO = undefined;
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("Demo: anmelden liefert Probe-Person", async () => {
  globalThis.DEMO = true;
  const q = oeffneQuelle({});
  expect(q.demo).toBe(true);
  expect((await q.anmelden()).name).toBe("Probe-Person");
});

test("Demo: tabelle liefert Startdaten, unbekannte leer", async () => {
  globalThis.DEMO = true;
  const q = oeffneQuelle({ x: [{ id: "1", erstellt_am: "2026-01-01T00:00:00Z", titel: "A" }] });
  expect(await q.tabelle("x").liste()).toHaveLength(1);
  expect(await q.tabelle("y").liste()).toEqual([]);
});

test("Demo: mitteilen ist ein no-op", async () => {
  globalThis.DEMO = true;
  const q = oeffneQuelle({});
  await expect(
    q.mitteilen({ app: "probe", titel: "a", text: "b", ziel_url: "/", faellig_um: "2026-01-01T00:00:00Z" }),
  ).resolves.toBeUndefined();
});

test("Demo: aboSpeichern ist ein no-op", async () => {
  globalThis.DEMO = true;
  const q = oeffneQuelle({});
  await expect(
    q.aboSpeichern({ endpoint: "https://example.invalid/e", p256dh: "P", auth_schluessel: "A", geraet: "G" }),
  ).resolves.toBeUndefined();
});

test("Supabase: tabelle schreibt zuerst lokal, auch ohne Netz", async () => {
  const ohneNetz = () => {
    throw new TypeError("Failed to fetch");
  };
  vi.stubGlobal("supabase", { createClient: () => ({ from: ohneNetz }) });
  window.BACKEND_CONFIG = { url: "x", key: "y", bucket: "b" };
  const q = oeffneQuelle({}, { praefix: "probe" });
  const z = await q.tabelle("probe_x", { regeln: { sicher: { erledigt: false } } }).anlegen({ titel: "A" });
  expect(z).toMatchObject({ titel: "A", id: expect.any(String) });
  expect(await q.tabelle("probe_x").liste()).toEqual([z]);
});

test("Demo: status meldet Netz und keine wartenden Änderungen", async () => {
  globalThis.DEMO = true;
  const q = oeffneQuelle({});
  expect(await q.status.wartend()).toBe(0);
  /** @type {any[]} */
  const gesehen = [];
  const ende = q.status.abo((s) => gesehen.push(s));
  await new Promise((r) => setTimeout(r));
  expect(gesehen[0]).toEqual({ online: navigator.onLine, wartend: 0 });
  window.dispatchEvent(new Event("offline"));
  await new Promise((r) => setTimeout(r));
  ende();
  expect(gesehen.length).toBeGreaterThan(1);
});

test("Supabase: status zählt wartende Änderungen und meldet sie nach einem Schreibzugriff", async () => {
  const ohneNetz = () => {
    throw new TypeError("Failed to fetch");
  };
  vi.stubGlobal("supabase", {
    createClient: () => ({ from: ohneNetz, channel: () => ({ on: () => ({ subscribe: () => ({}) }) }) }),
  });
  window.BACKEND_CONFIG = { url: "x", key: "y", bucket: "b" };
  const q = oeffneQuelle({}, { praefix: "probe_status" });
  /** @type {number[]} */
  const zahlen = [];
  const ende = q.status.abo((s) => zahlen.push(s.wartend));
  await q.tabelle("probe_x").anlegen({ titel: "A" });
  await vi.waitFor(() => expect(zahlen).toContain(1));
  expect(await q.status.wartend()).toBe(1);
  ende();
});

/** Quelle mit einem Eintrag in der Warteschlange (offline angelegt) und prüfbarer Abmeldung. */
async function mitAbmeldung(/** @type {string} */ praefix, /** @type {boolean} */ wartet) {
  const ohneNetz = () => {
    throw new TypeError("Failed to fetch");
  };
  const abmelden = vi.fn(async () => ({ error: null }));
  vi.stubGlobal("supabase", { createClient: () => ({ from: ohneNetz }) });
  window.BACKEND_CONFIG = { url: "x", key: "y", bucket: "b" };
  // client() ist ein Singleton aus dem ersten Test: dessen Objekt bekommt hier die Abmeldung.
  client().auth = { signOut: abmelden };
  const neu = vi.fn();
  vi.spyOn(location, "reload").mockImplementation(neu);
  const q = oeffneQuelle({}, { praefix });
  const z = await q.tabelle("probe_x").anlegen({ titel: "A" });
  if (!wartet) {
    const lokal = await oeffneLokal(praefix);
    await lokal.erledigt((await lokal.warteschlange()).map((e) => e.nr));
  }
  return { q, abmelden, neu, z };
}

test("Supabase: Abmelden mit wartenden Änderungen wird verweigert, nichts gelöscht", async () => {
  const { q, abmelden, z } = await mitAbmeldung("probe_aus1", true);
  expect(await q.abmelden()).toBe(false);
  expect(toast).toHaveBeenCalledWith("Erst mit Netz abmelden – Änderungen warten noch");
  expect(abmelden).not.toHaveBeenCalled();
  expect(await q.tabelle("probe_x").liste()).toEqual([z]);
});

test("Supabase: Abmelden offline wird verweigert, Sitzung bleibt", async () => {
  const { q, abmelden, neu } = await mitAbmeldung("probe_aus2", false);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  localStorage.setItem("haus-auth", "{}");
  expect(await q.abmelden()).toBe(false);
  expect(abmelden).not.toHaveBeenCalled();
  expect(neu).not.toHaveBeenCalled();
  expect(localStorage.getItem("haus-auth")).toBe("{}");
});

test("Supabase: Abmelden online ohne Wartende meldet lokal ab, leert, vergisst den Namen", async () => {
  const { q, abmelden, neu } = await mitAbmeldung("probe_aus3", false);
  localStorage.setItem("haus-name", "Probe");
  expect(await q.abmelden()).toBe(true);
  expect(abmelden).toHaveBeenCalledWith({ scope: "local" });
  expect(localStorage.getItem("haus-name")).toBeNull();
  expect(await q.tabelle("probe_x").liste()).toEqual([]);
  expect(neu).toHaveBeenCalled();
});
