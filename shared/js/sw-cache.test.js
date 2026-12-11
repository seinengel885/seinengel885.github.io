import { beforeAll, describe, expect, it } from "vitest";

/** @type {any} */
let c;
beforeAll(async () => {
  await import("./sw-cache.js");
  c = /** @type {any} */ (globalThis).swCache;
});

const SCOPE = "https://probe.example/probe/";

describe("speicherName", () => {
  it("enthält die Versionsnummer", () => {
    expect(c.speicherName(33)).toBe("app-33");
  });
  it("neuer Speichername bei neuer Version", () => {
    expect(c.speicherName(34)).not.toBe(c.speicherName(33));
  });
});

describe("sollSpeichern", () => {
  it("eigene CSS- und JS-Dateien ja, auch gemeinsame außerhalb des Scopes", () => {
    expect(c.sollSpeichern(`${SCOPE}app.css`, SCOPE)).toBe(true);
    expect(c.sollSpeichern("https://probe.example/shared/js/quelle.js", SCOPE)).toBe(true);
  });
  it("Supabase nie", () => {
    expect(c.sollSpeichern("https://abc.supabase.co/rest/v1/probe_eintraege", SCOPE)).toBe(false);
    expect(c.sollSpeichern("https://abc.supabase.co/rest/v1/x", "https://abc.supabase.co/")).toBe(false);
  });
  it("fremde Herkunft nein", () => {
    expect(c.sollSpeichern("https://anders.example/x.js", SCOPE)).toBe(false);
  });
  it("nur GET", () => {
    expect(c.sollSpeichern(`${SCOPE}app.css`, SCOPE, "GET")).toBe(true);
    expect(c.sollSpeichern(`${SCOPE}app.css`, SCOPE, "POST")).toBe(false);
  });
  it("kaputte Adresse nein", () => {
    expect(c.sollSpeichern("http://", SCOPE)).toBe(false);
  });
});

/** Speicher im Arbeitsspeicher mit der Schnittstelle von CacheStorage. */
function speicherAttrappe() {
  /** @type {Map<string, Map<string, Response>>} */
  const alle = new Map();
  const oeffne = (/** @type {string} */ name) => {
    if (!alle.has(name)) alle.set(name, new Map());
    const m = /** @type {Map<string, Response>} */ (alle.get(name));
    const url = (/** @type {any} */ r) => (typeof r === "string" ? r : r.url);
    return {
      match: async (/** @type {any} */ r) => m.get(url(r))?.clone(),
      put: async (/** @type {any} */ r, /** @type {Response} */ a) => void m.set(url(r), a),
      keys: async () => [...m.keys()].map((u) => ({ url: u })),
    };
  };
  return {
    alle,
    open: async (/** @type {string} */ name) => oeffne(name),
    keys: async () => [...alle.keys()],
    delete: async (/** @type {string} */ name) => alle.delete(name),
  };
}

/**
 * Fetch-Ereignis-Attrappe; `antwort` liefert das Promise aus respondWith.
 * @param {string} url
 * @param {string} [mode]
 */
function abruf(url, mode = "no-cors") {
  /** @type {Promise<Response> | undefined} */
  let antwort;
  /** @type {Promise<unknown>[]} */
  const warten = [];
  const ereignis = {
    type: "fetch",
    request: { url, method: "GET", mode },
    respondWith: (/** @type {Promise<Response>} */ p) => {
      antwort = p;
    },
    waitUntil: (/** @type {Promise<unknown>} */ p) => void warten.push(p),
  };
  return { ereignis, antwort: () => antwort, warten };
}

describe("behandle", () => {
  /** @param {(url: string) => Promise<Response>} netz */
  const umgebung = (netz) => {
    const caches = speicherAttrappe();
    const g = /** @type {any} */ (globalThis);
    g.caches = caches;
    g.fetch = netz;
    g.registration = { scope: SCOPE };
    return caches;
  };

  it("antwortet aus dem Speicher und erneuert im Hintergrund", async () => {
    const caches = umgebung(async () => new Response("neu"));
    await (await caches.open("app-1")).put(`${SCOPE}app.css`, new Response("alt"));
    const a = abruf(`${SCOPE}app.css`);
    c.behandle(a.ereignis, 1);
    expect(await (await a.antwort())?.text()).toBe("alt");
    await Promise.all(a.warten);
    expect(await (await (await caches.open("app-1")).match(`${SCOPE}app.css`))?.text()).toBe("neu");
  });

  it("Navigation offline ohne Treffer: gespeicherte index.html", async () => {
    const caches = umgebung(async () => {
      throw new TypeError("offline");
    });
    await (await caches.open("app-1")).put(`${SCOPE}index.html`, new Response("start"));
    const a = abruf(`${SCOPE}?demo`, "navigate");
    c.behandle(a.ereignis, 1);
    expect(await (await a.antwort())?.text()).toBe("start");
  });

  it("Supabase-Abrufe bleiben unberührt", () => {
    umgebung(async () => new Response(""));
    const a = abruf("https://abc.supabase.co/rest/v1/x");
    c.behandle(a.ereignis, 1);
    expect(a.antwort()).toBeUndefined();
  });

  it("install holt index.html und alles aus dem alten Speicher frisch in den neuen", async () => {
    const caches = umgebung(
      async (/** @type {any} */ u) => new Response(`frisch ${typeof u === "string" ? u : u.url}`),
    );
    await (await caches.open("app-1")).put(`${SCOPE}app.css`, new Response("alt"));
    /** @type {Promise<unknown>[]} */
    const warten = [];
    c.behandle({ type: "install", waitUntil: (/** @type {Promise<unknown>} */ p) => warten.push(p) }, 2);
    await Promise.all(warten);
    const neu = await caches.open("app-2");
    expect(await (await neu.match(`${SCOPE}app.css`))?.text()).toBe(`frisch ${SCOPE}app.css`);
    expect(await neu.match(`${SCOPE}index.html`)).toBeDefined();
  });

  it("activate löscht alte app-Speicher, andere bleiben", async () => {
    const caches = umgebung(async () => new Response(""));
    for (const n of ["app-1", "app-2", "fremd"]) await caches.open(n);
    /** @type {Promise<unknown>[]} */
    const warten = [];
    /** @type {any} */ (globalThis).clients = { claim: async () => {} };
    c.behandle({ type: "activate", waitUntil: (/** @type {Promise<unknown>} */ p) => warten.push(p) }, 2);
    await Promise.all(warten);
    expect([...caches.alle.keys()].sort()).toEqual(["app-2", "fremd"]);
  });
});
