// @vitest-environment happy-dom
import "fake-indexeddb/auto";
import { afterEach, expect, test, vi } from "vitest";
import { oeffneQuelle } from "./quelle.js";
import { client } from "./supabase.js";

afterEach(() => {
  globalThis.DEMO = undefined;
  localStorage.clear();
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

test("Supabase: abmelden leert den lokalen Speicher", async () => {
  const ohneNetz = () => {
    throw new TypeError("Failed to fetch");
  };
  const abmelden = vi.fn(async () => ({}));
  vi.stubGlobal("supabase", { createClient: () => ({ from: ohneNetz }) });
  window.BACKEND_CONFIG = { url: "x", key: "y", bucket: "b" };
  // client() ist ein Singleton aus dem ersten Test: dessen Objekt bekommt hier die Abmeldung.
  client().auth = { signOut: abmelden };
  vi.spyOn(location, "reload").mockImplementation(() => {});
  const q = oeffneQuelle({}, { praefix: "probe_aus" });
  await q.tabelle("probe_x").anlegen({ titel: "A" });
  await q.abmelden();
  expect(abmelden).toHaveBeenCalled();
  expect(await q.status.wartend()).toBe(0);
  expect(await q.tabelle("probe_x").liste()).toEqual([]);
});
