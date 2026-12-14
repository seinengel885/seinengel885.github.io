/* Fake-Supabase für E2E-Tests: eine In-Memory-Datenbank, die mehrere Browser-Kontexte teilen (wie zwei Geräte).
   Bedient REST (select/insert/upsert/update/delete mit eq/gt), kern_verlauf, allowed_users und die Anmeldung.
   Kein page.route: Abfangen schaltet in Chromium den Service Worker für Navigationen ab (kein Offline-Start).
   Stattdessen ersetzt ein Init-Skript fetch/WebSocket für die Supabase-URL und fragt über eine Bindung hier an.
   Offline: `offline(true)` aus `verbindeFake` trennt Gerät und Fake-Verbindung zusammen. */
import { readFileSync } from "node:fs";

const CONFIG = readFileSync(new URL("../shared/config.js", import.meta.url), "utf8");
/** Supabase-URL aus shared/config.js. */
export const SUPABASE_URL = /url:\s*"([^"]+)"/.exec(CONFIG)?.[1] ?? "";

const PERSON = { id: "00000000-0000-4000-8000-000000000001", email: "test@example.org" };

/**
 * Neue gemeinsame Datenbank. `zeit` liefert streng steigende Zeitstempel (Versionsmarke `geaendert_am`).
 * @param {Record<string, any[]>} [start] Zeilen je Tabelle
 */
export function fakeDatenbank(start = {}) {
  /** @type {Map<string, any[]>} */
  const tabellen = new Map(Object.entries(structuredClone(start)));
  let uhr = Date.parse("2026-12-01T00:00:00Z");
  const zeit = () => new Date((uhr += 1000)).toISOString();
  const tabelle = (/** @type {string} */ n) => {
    if (!tabellen.has(n)) tabellen.set(n, []);
    return /** @type {any[]} */ (tabellen.get(n));
  };
  /** Verlauf wie der Trigger: alter Stand je Update/Löschen. */
  const verlauf = (/** @type {string} */ n, /** @type {any} */ alt) =>
    tabelle("kern_verlauf").push({ tabelle: n, zeilen_id: alt.id, alt: { ...alt }, erstellt_am: zeit() });
  return { tabellen, tabelle, zeit, verlauf };
}

/**
 * Filter aus der PostgREST-Query (`spalte=eq.wert`, `gt.`); `select`, `order` usw. werden übergangen.
 * @param {URLSearchParams} q
 * @returns {(z: any) => boolean}
 */
function filter(q) {
  /** @type {((z: any) => boolean)[]} */
  const teile = [];
  for (const [k, v] of q) {
    if (["select", "order", "limit", "on_conflict", "columns"].includes(k)) continue;
    const [op, ...rest] = v.split(".");
    const wert = rest.join(".");
    if (op === "eq") teile.push((z) => String(z[k]) === wert);
    if (op === "gt") teile.push((z) => String(z[k]) > wert);
  }
  return (z) => teile.every((t) => t(z));
}

/**
 * Hängt das Fake-Backend an einen Browser-Kontext und legt eine gültige Sitzung ab (keine Anmeldemaske).
 * @param {import("@playwright/test").BrowserContext} context
 * @param {ReturnType<typeof fakeDatenbank>} db
 * @returns {Promise<{ offline: (an: boolean) => Promise<void>, gesehen: string[] }>} `offline` schaltet Gerät und Fake-Verbindung
 *   zusammen; `gesehen` listet beantwortete REST-Anfragen dieses Geräts („METHODE tabelle?query“)
 */
export async function verbindeFake(context, db) {
  const kopf = { alg: "HS256", typ: "JWT" };
  const ablauf = Math.floor(Date.now() / 1000) + 24 * 3600;
  const b64 = (/** @type {any} */ o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const token = `${b64(kopf)}.${b64({ sub: PERSON.id, email: PERSON.email, exp: ablauf, role: "authenticated" })}.x`;
  const sitzung = {
    access_token: token,
    token_type: "bearer",
    expires_in: 24 * 3600,
    expires_at: ablauf,
    refresh_token: "fake",
    user: { id: PERSON.id, email: PERSON.email, aud: "authenticated", role: "authenticated" },
  };
  await context.addInitScript((s) => {
    if (!localStorage.getItem("haus-auth")) localStorage.setItem("haus-auth", s);
  }, JSON.stringify(sitzung));
  let getrennt = false;
  /** @type {string[]} */
  const gesehen = [];
  await context.exposeBinding("__fakeSupabase", (_quelle, /** @type {Anfrage} */ a) => {
    if (getrennt) return null;
    const pfad = new URL(a.url).pathname;
    if (pfad.startsWith("/auth/")) return { status: 200, json: sitzung.user };
    if (!pfad.startsWith("/rest/")) return { status: 404, json: {} };
    return antwort(db, a, gesehen);
  });
  await context.addInitScript((basis) => {
    const echt = window.fetch.bind(window);
    window.fetch = async (eingabe, init = {}) => {
      const url = typeof eingabe === "string" ? eingabe : eingabe instanceof URL ? eingabe.href : eingabe.url;
      if (!url.startsWith(basis)) return echt(eingabe, init);
      const methode = init.method ?? (eingabe instanceof Request ? eingabe.method : "GET");
      const body = typeof init.body === "string" ? init.body : null;
      const r = await /** @type {any} */ (window).__fakeSupabase({ url, methode, body });
      if (!r) throw new TypeError("Failed to fetch");
      return new Response(r.status === 204 ? null : JSON.stringify(r.json), {
        status: r.status,
        headers: { "content-type": "application/json" },
      });
    };
    const EchtWS = window.WebSocket;
    // Realtime: bleibt still im Verbindungsaufbau (kein echter Server).
    window.WebSocket = /** @type {any} */ (
      function (/** @type {string} */ url, /** @type {any} */ p) {
        if (!String(url).includes(new URL(basis).host)) return new EchtWS(url, p);
        return Object.assign(new EventTarget(), { readyState: 0, url, send() {}, close() {} });
      }
    );
  }, SUPABASE_URL);
  return {
    gesehen,
    async offline(an) {
      getrennt = an;
      await context.setOffline(an);
    },
  };
}

/** @typedef {{ url: string, methode: string, body: string | null }} Anfrage */

/**
 * Beantwortet eine REST-Anfrage gegen die Fake-Datenbank.
 * @param {ReturnType<typeof fakeDatenbank>} db
 * @param {Anfrage} anfrage
 * @param {string[]} gesehen
 * @returns {{ status: number, json: any }}
 */
function antwort(db, anfrage, gesehen) {
  const url = new URL(anfrage.url);
  const name = url.pathname.split("/").pop() ?? "";
  const methode = anfrage.methode.toUpperCase();
  gesehen.push(`${methode} ${name}${decodeURIComponent(url.search)}`);
  if (name === "allowed_users") return { status: 200, json: [{ name: "Testperson" }] };
  const zeilen = db.tabelle(name);
  const passt = filter(url.searchParams);
  if (methode === "GET") return { status: 200, json: zeilen.filter(passt) };
  if (methode === "POST") {
    const body = JSON.parse(anfrage.body ?? "null");
    const neu = (Array.isArray(body) ? body : [body]).map((w) => {
      const i = zeilen.findIndex((z) => z.id === w.id);
      const jetzt = db.zeit();
      if (i < 0) {
        const z = { erstellt_am: jetzt, ...w, geaendert_am: jetzt };
        zeilen.push(z);
        return z;
      }
      db.verlauf(name, zeilen[i]);
      zeilen[i] = { ...zeilen[i], ...w, geaendert_am: jetzt };
      return zeilen[i];
    });
    return { status: 201, json: neu };
  }
  const treffer = zeilen.filter(passt);
  if (methode === "PATCH") {
    const werte = JSON.parse(anfrage.body ?? "{}");
    for (const z of treffer) {
      db.verlauf(name, z);
      Object.assign(z, werte, { geaendert_am: db.zeit() });
    }
    return { status: 200, json: treffer };
  }
  if (methode === "DELETE") {
    for (const z of treffer) {
      db.verlauf(name, z);
      zeilen.splice(zeilen.indexOf(z), 1);
    }
    return { status: 200, json: treffer };
  }
  return { status: 405, json: { message: methode } };
}
