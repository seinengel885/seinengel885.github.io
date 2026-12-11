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
  expect(await pushStatus()).toBe("nicht-unterstuetzt");
  const speichern = vi.fn();
  expect(await pushAktivieren({ speichern })).toBe("nicht-unterstuetzt");
  expect(frage).not.toHaveBeenCalled();
  expect(speichern).not.toHaveBeenCalled();
});

test("Berechtigung denied: abgelehnt", async () => {
  umgebung("denied");
  expect(await pushStatus()).toBe("abgelehnt");
});

/** @param {any} abo */
function mitAbo(abo) {
  vi.stubGlobal("navigator", {
    userAgent: "Probe-Gerät",
    serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => abo } }) },
  });
}

test("default: nicht erlaubt", async () => {
  umgebung("default");
  expect(await pushStatus()).toBe("nicht-erlaubt");
});

test("granted mit Abo: aktiv", async () => {
  umgebung("granted");
  mitAbo({});
  expect(await pushStatus()).toBe("aktiv");
});

test("granted ohne Abo oder ohne Registrierung: nicht erlaubt (muss noch abonniert werden)", async () => {
  umgebung("granted");
  mitAbo(null);
  expect(await pushStatus()).toBe("nicht-erlaubt");
  vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => undefined } });
  expect(await pushStatus()).toBe("nicht-erlaubt");
});

test("Aktivieren bei erteilter Erlaubnis ohne Abo abonniert trotzdem", async () => {
  umgebung("granted");
  const speichern = vi.fn(async () => {});
  vi.stubGlobal("BACKEND_CONFIG", { vapid: "AQID" });
  vi.stubGlobal("navigator", {
    userAgent: "Probe-Gerät",
    serviceWorker: {
      getRegistration: async () => undefined,
      register: async () => ({}),
      ready: Promise.resolve({
        pushManager: { subscribe: async () => ({ toJSON: () => ({ endpoint: "https://e.invalid/", keys: {} }) }) },
      }),
    },
  });
  expect(await pushAktivieren({ speichern })).toBe("aktiv");
  expect(speichern).toHaveBeenCalled();
});

test("Aktivieren: fragt, nutzt die bestehende Anmeldung, speichert das Abo", async () => {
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
  expect(await pushAktivieren({ speichern })).toBe("aktiv");
  expect(frage).toHaveBeenCalled();
  expect(register).not.toHaveBeenCalled();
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
  expect(await pushAktivieren({ speichern })).toBe("abgelehnt");
  expect(speichern).not.toHaveBeenCalled();
});

/**
 * Umgebung, in der das Abonnieren/Speichern gezielt scheitert.
 * @param {{ subscribe: () => Promise<any>, speichern: any }} opt
 */
function mitFehler({ subscribe, speichern }) {
  umgebung("granted");
  vi.stubGlobal("BACKEND_CONFIG", { vapid: "AQID" });
  vi.stubGlobal("navigator", {
    userAgent: "Probe-Gerät",
    serviceWorker: { register: async () => ({}), ready: Promise.resolve({ pushManager: { subscribe } }) },
  });
  return speichern;
}

test("subscribe wirft: Fehler geht weiter, nichts gespeichert", async () => {
  const speichern = vi.fn();
  mitFehler({
    subscribe: async () => {
      throw new Error("Abo nicht möglich");
    },
    speichern,
  });
  await expect(pushAktivieren({ speichern })).rejects.toThrow("Abo nicht möglich");
  expect(speichern).not.toHaveBeenCalled();
});

test("speichern wirft: Fehler geht weiter", async () => {
  const speichern = vi.fn(async () => {
    throw new Error("Speichern fehlgeschlagen");
  });
  mitFehler({
    subscribe: async () => ({ toJSON: () => ({ endpoint: "https://e.invalid/", keys: {} }) }),
    speichern,
  });
  await expect(pushAktivieren({ speichern })).rejects.toThrow("Speichern fehlgeschlagen");
});

test("Erlaubnis beim Aktivieren abgelehnt: kein Service Worker, kein Abo", async () => {
  umgebung("default", "denied");
  const register = vi.fn();
  vi.stubGlobal("navigator", { userAgent: "Probe-Gerät", serviceWorker: { register } });
  const speichern = vi.fn();
  expect(await pushAktivieren({ speichern })).toBe("abgelehnt");
  expect(register).not.toHaveBeenCalled();
  expect(speichern).not.toHaveBeenCalled();
});

test("Erlaubnis wird vor dem ersten await angefragt (Nutzergeste)", () => {
  const frage = umgebung("default", "denied");
  pushAktivieren({ speichern: vi.fn() });
  expect(frage).toHaveBeenCalled();
});

test("Service Worker wird nicht bereit (Anmeldung gescheitert): Fehler nach kurzer Wartezeit", async () => {
  vi.useFakeTimers();
  try {
    umgebung("granted");
    vi.stubGlobal("BACKEND_CONFIG", { vapid: "AQID" });
    const subscribe = vi.fn();
    vi.stubGlobal("navigator", {
      userAgent: "Probe-Gerät",
      serviceWorker: { ready: new Promise(() => {}), pushManager: { subscribe } },
    });
    const speichern = vi.fn();
    const ergebnis = expect(pushAktivieren({ speichern })).rejects.toThrow("Service Worker");
    await vi.advanceTimersByTimeAsync(10_000);
    await ergebnis;
    expect(subscribe).not.toHaveBeenCalled();
    expect(speichern).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
