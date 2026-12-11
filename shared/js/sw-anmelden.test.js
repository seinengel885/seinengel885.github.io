import { afterEach, expect, it, vi } from "vitest";
import { meldeServiceWorkerAn } from "./sw-anmelden.js";

afterEach(() => vi.unstubAllGlobals());

it("meldet an und schickt dem aktiven Service Worker die schon geladenen Dateien", async () => {
  const postMessage = vi.fn();
  const register = vi.fn(async () => ({}));
  vi.stubGlobal("navigator", { serviceWorker: { register, ready: Promise.resolve({ active: { postMessage } }) } });
  vi.stubGlobal("location", { href: "https://probe.example/probe/?demo" });
  vi.stubGlobal("performance", { getEntriesByType: () => [{ name: "https://probe.example/shared/js/a.js" }] });
  await meldeServiceWorkerAn("sw.js");
  // updateViaCache "none": neue version.js (per importScripts) wird ohne HTTP-Zwischenspeicher bemerkt.
  expect(register).toHaveBeenCalledWith("sw.js", { scope: "./", updateViaCache: "none" });
  expect(postMessage).toHaveBeenCalledWith({
    typ: "speichern",
    urls: ["https://probe.example/probe/?demo", "https://probe.example/shared/js/a.js"],
  });
});

it("ohne Service-Worker-Unterstützung: nichts, kein Fehler", async () => {
  vi.stubGlobal("navigator", {});
  await expect(meldeServiceWorkerAn("sw.js")).resolves.toBeUndefined();
});

it("Anmeldung scheitert (z. B. in der Vorschau): nur Konsolenmeldung", async () => {
  const fehler = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("navigator", { serviceWorker: { register: async () => Promise.reject(new Error("nein")) } });
  await expect(meldeServiceWorkerAn("sw.js")).resolves.toBeUndefined();
  expect(fehler).toHaveBeenCalled();
});
