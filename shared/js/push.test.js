// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { pushAktivieren, pushStatus, urlB64ZuBytes } from "./push.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  // biome-ignore lint/performance/noDelete: Testumgebung zurücksetzen
  delete (/** @type {any} */ (window).PushManager);
});

/**
 * @param {string} permission Stand vor der Frage
 * @param {string} [antwort] Antwort auf die Frage
 */
function umgebung(permission, antwort = permission) {
  const requestPermission = vi.fn(async () => antwort);
  vi.stubGlobal("navigator", { userAgent: "Probe-Gerät", serviceWorker: {} });
  vi.stubGlobal("Notification", { permission, requestPermission });
  /** @type {any} */ (window).PushManager = class {};
  return requestPermission;
}

test("urlB64ZuBytes wandelt Base64url in Bytes", () => {
  expect([...urlB64ZuBytes("AQID")]).toEqual([1, 2, 3]);
  expect([...urlB64ZuBytes("-_8")]).toEqual([251, 255]);
});

test("ohne PushManager: nicht unterstützt, keine Erlaubnisfrage", async () => {
  const frage = vi.fn();
  vi.stubGlobal("Notification", { permission: "default", requestPermission: frage });
  expect(pushStatus()).toBe("nicht-unterstuetzt");
  const speichern = vi.fn();
  expect(await pushAktivieren({ swUrl: "sw.js", scope: "./", speichern })).toBe("nicht-unterstuetzt");
  expect(frage).not.toHaveBeenCalled();
  expect(speichern).not.toHaveBeenCalled();
});

test("Berechtigung denied: abgelehnt", () => {
  umgebung("denied");
  expect(pushStatus()).toBe("abgelehnt");
});

test("default: nicht erlaubt, granted: aktiv", () => {
  umgebung("default");
  expect(pushStatus()).toBe("nicht-erlaubt");
  umgebung("granted");
  expect(pushStatus()).toBe("aktiv");
});

test("Aktivieren: fragt, meldet SW an, speichert das Abo", async () => {
  const frage = umgebung("granted");
  const abo = {
    toJSON: () => ({ endpoint: "https://example.invalid/e", keys: { p256dh: "P", auth: "A" } }),
  };
  const subscribe = vi.fn(async () => abo);
  const register = vi.fn(async () => ({}));
  vi.stubGlobal("navigator", {
    userAgent: "Probe-Gerät",
    serviceWorker: { register, ready: Promise.resolve({ pushManager: { subscribe } }) },
  });
  vi.stubGlobal("BACKEND_CONFIG", { vapid: "AQID" });
  const speichern = vi.fn(async () => {});
  expect(await pushAktivieren({ swUrl: "sw.js", scope: "./", speichern })).toBe("aktiv");
  expect(frage).toHaveBeenCalled();
  expect(register).toHaveBeenCalledWith("sw.js", { scope: "./" });
  expect(speichern).toHaveBeenCalledWith({
    endpoint: "https://example.invalid/e",
    p256dh: "P",
    auth_schluessel: "A",
    geraet: "Probe-Gerät",
  });
});

test("Erlaubnis verweigert: abgelehnt, kein Abo", async () => {
  umgebung("default", "denied");
  const speichern = vi.fn();
  expect(await pushAktivieren({ swUrl: "sw.js", scope: "./", speichern })).toBe("abgelehnt");
  expect(speichern).not.toHaveBeenCalled();
});
