// @vitest-environment happy-dom
import "fake-indexeddb/auto";
import { afterEach, expect, test, vi } from "vitest";
import { oeffneQuelle } from "./quelle.js";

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
