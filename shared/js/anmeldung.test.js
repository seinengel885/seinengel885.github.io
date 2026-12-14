// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { abmelden, anmelden } from "./anmeldung.js";

/** @type {any} */
const sb = {};
/** @type {((e: string, s: any) => void)[]} */
let hoerer;

beforeEach(() => {
  hoerer = [];
  // client() ist ein Singleton: das Objekt bleibt, die Methoden werden je Test ersetzt.
  Object.assign(sb, {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: (/** @type {any} */ cb) => {
        hoerer.push(cb);
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { name: "Probe-Person" } }) }) }),
  });
  vi.stubGlobal("supabase", { createClient: () => sb });
  window.BACKEND_CONFIG = { url: "x", key: "y", bucket: "b" };
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
  localStorage.clear();
});

const warte = () => new Promise((r) => setTimeout(r));

test("ohne Sitzung: deckende Vollfläche, nach Anmeldung entfernt", async () => {
  const ergebnis = anmelden();
  await warte();
  const flaeche = document.querySelector("#anmeldung");
  expect(flaeche?.className).toBe("b-vollflaeche");
  for (const cb of hoerer) cb("SIGNED_IN", { user: { id: "1", email: "probe@example.invalid" } });
  expect((await ergebnis).name).toBe("Probe-Person");
  expect(document.querySelector("#anmeldung")).toBeNull();
});

test("getSession-Fehler wird protokolliert, Anmeldung erscheint", async () => {
  const fehler = vi.spyOn(console, "error").mockImplementation(() => {});
  sb.auth.getSession = async () => ({ data: { session: null }, error: new Error("kaputt") });
  anmelden();
  await warte();
  expect(fehler).toHaveBeenCalled();
  expect(document.querySelector("#anmeldung")).not.toBeNull();
});

test("SIGNED_OUT lädt die Seite neu", async () => {
  const neu = vi.fn();
  vi.spyOn(location, "reload").mockImplementation(neu);
  sb.auth.getSession = async () => ({
    data: { session: { user: { id: "1", email: "probe@example.invalid" } } },
    error: null,
  });
  await anmelden();
  for (const cb of hoerer) cb("SIGNED_OUT", null);
  expect(neu).toHaveBeenCalledTimes(1);
});

const SITZUNG = {
  access_token: "a",
  refresh_token: "r",
  expires_at: 1,
  user: { id: "1", email: "probe@example.invalid" },
};

test("offline ohne frisches token: gespeicherte Person gilt als angemeldet, keine Maske", async () => {
  localStorage.setItem("haus-auth", JSON.stringify(SITZUNG));
  const netz = Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError" });
  sb.auth.getSession = async () => ({ data: { session: null }, error: netz });
  sb.from = () => {
    throw new TypeError("Failed to fetch");
  };
  const person = await anmelden();
  expect(person).toMatchObject({ id: "1", email: "probe@example.invalid", name: "probe" });
  expect(document.querySelector("#anmeldung")).toBeNull();
});

test("gemerkter Name: Anmeldung wartet nicht auf den Server (langsames Netz), Name wird im Hintergrund erneuert", async () => {
  localStorage.setItem("haus-name", "Probe-Alt");
  sb.auth.getSession = async () => ({ data: { session: SITZUNG }, error: null });
  /** @type {(v: any) => void} */
  let antworten = () => {};
  sb.from = () => ({ select: () => ({ maybeSingle: () => new Promise((ok) => (antworten = ok)) }) });
  const person = await anmelden();
  expect(person.name).toBe("Probe-Alt");
  antworten({ data: { name: "Probe-Neu" } });
  await warte();
  expect(localStorage.getItem("haus-name")).toBe("Probe-Neu");
});

test("offline mit gespeicherter Sitzung: wartet nicht auf getSession (Token-Erneuerung hängt ohne Netz)", async () => {
  localStorage.setItem("haus-auth", JSON.stringify(SITZUNG));
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  sb.auth.getSession = () => new Promise(() => {});
  sb.from = () => {
    throw new TypeError("Failed to fetch");
  };
  const person = await anmelden();
  expect(person).toMatchObject({ id: "1", email: "probe@example.invalid" });
  expect(document.querySelector("#anmeldung")).toBeNull();
});

test("Fehler ohne Netzbezug: auch mit gespeicherter Sitzung erscheint die Maske", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.setItem("haus-auth", JSON.stringify(SITZUNG));
  sb.auth.getSession = async () => ({ data: { session: null }, error: new Error("abgelehnt") });
  anmelden();
  await warte();
  expect(document.querySelector("#anmeldung")).not.toBeNull();
});

test("offline ohne gespeicherte Sitzung: Maske", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.removeItem("haus-auth");
  const netz = Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError" });
  sb.auth.getSession = async () => ({ data: { session: null }, error: netz });
  anmelden();
  await warte();
  expect(document.querySelector("#anmeldung")).not.toBeNull();
});

test("abmelden: scheitert das Aufräumen, ist man trotzdem abgemeldet (Neuladen)", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const neu = vi.fn();
  vi.spyOn(location, "reload").mockImplementation(neu);
  sb.auth.signOut = vi.fn(async () => ({ error: null }));
  await abmelden(async () => {
    throw new Error("kaputt");
  });
  expect(sb.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(neu).toHaveBeenCalledTimes(1);
});

test("abmelden: Fehler der Abmeldung wird geworfen, nichts aufgeräumt", async () => {
  const aufraeumen = vi.fn();
  sb.auth.signOut = async () => ({ error: new Error("nein") });
  await expect(abmelden(aufraeumen)).rejects.toThrow("nein");
  expect(aufraeumen).not.toHaveBeenCalled();
});
