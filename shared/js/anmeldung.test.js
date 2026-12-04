// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { anmelden } from "./anmeldung.js";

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
