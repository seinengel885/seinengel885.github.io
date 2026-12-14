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
    expect(c.speicherName(33, "_vorlage")).toBe("app-_vorlage-33");
  });
  it("neuer Speichername bei neuer Version", () => {
    expect(c.speicherName(34, "probe")).not.toBe(c.speicherName(33, "probe"));
  });
  it("je App ein eigener Speicher", () => {
    expect(c.speicherName(33, "probe")).not.toBe(c.speicherName(33, "andere"));
  });
});

describe("appOrdner", () => {
  it("letzter Ordner des Scopes", () => {
    expect(c.appOrdner(SCOPE)).toBe("probe");
    expect(c.appOrdner("https://probe.example/a/b/")).toBe("b");
  });
  it("Scope an der Wurzel", () => {
    expect(c.appOrdner("https://probe.example/")).toBe("start");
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
  it("Adressen mit Anmeldedaten nein", () => {
    expect(c.sollSpeichern(`${SCOPE}?code=abc`, SCOPE)).toBe(false);
    expect(c.sollSpeichern(`${SCOPE}#access_token=abc&x=1`, SCOPE)).toBe(false);
    expect(c.sollSpeichern(`${SCOPE}?demo#oben`, SCOPE)).toBe(true);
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
 * @param {string} [cache] `request.cache`
 */
function abruf(url, mode = "no-cors", cache = "default") {
  /** @type {Promise<Response> | undefined} */
  let antwort;
  /** @type {Promise<unknown>[]} */
  const warten = [];
  const ereignis = {
    type: "fetch",
    request: { url, method: "GET", mode, cache, headers: new Headers() },
    respondWith: (/** @type {Promise<Response>} */ p) => {
      antwort = p;
    },
    waitUntil: (/** @type {Promise<unknown>} */ p) => void warten.push(p),
  };
  return { ereignis, antwort: () => antwort, warten };
}

describe("behandle", () => {
  /** @param {(url: string, init?: any) => Promise<Response>} netz */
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
    await (await caches.open("app-probe-1")).put(`${SCOPE}app.css`, new Response("alt"));
    const a = abruf(`${SCOPE}app.css`);
    c.behandle(a.ereignis, 1);
    expect(await (await a.antwort())?.text()).toBe("alt");
    await Promise.all(a.warten);
    expect(await (await (await caches.open("app-probe-1")).match(`${SCOPE}app.css`))?.text()).toBe("neu");
  });

  it("Navigation offline ohne Treffer: gespeicherte index.html", async () => {
    const caches = umgebung(async () => {
      throw new TypeError("offline");
    });
    await (await caches.open("app-probe-1")).put(`${SCOPE}index.html`, new Response("start"));
    const a = abruf(`${SCOPE}?demo`, "navigate");
    c.behandle(a.ereignis, 1);
    expect(await (await a.antwort())?.text()).toBe("start");
  });

  it("no-store und reload gehen am Speicher vorbei ins Netz", async () => {
    const caches = umgebung(async () => new Response("neu"));
    await (await caches.open("app-probe-1")).put("https://probe.example/shared/version.js", new Response("alt"));
    for (const art of ["no-store", "reload"]) {
      const a = abruf("https://probe.example/shared/version.js", "no-cors", art);
      c.behandle(a.ereignis, 1);
      expect(a.antwort()).toBeUndefined();
    }
  });

  it("Speichern scheitert (z. B. Platz voll): Antwort kommt trotzdem", async () => {
    const caches = umgebung(async () => new Response("netz"));
    const speicher = await caches.open("app-probe-1");
    speicher.put = async () => {
      throw new Error("voll");
    };
    caches.open = async () => speicher;
    const a = abruf(`${SCOPE}app.css`);
    c.behandle(a.ereignis, 1);
    expect(await (await a.antwort())?.text()).toBe("netz");
  });

  it("speichert nur vollständige Antworten (200), keine Teilantworten", async () => {
    const caches = umgebung(async () => new Response("teil", { status: 206 }));
    const a = abruf(`${SCOPE}film.mp4`);
    c.behandle(a.ereignis, 1);
    expect((await a.antwort())?.status).toBe(206);
    expect(await (await caches.open("app-probe-1")).match(`${SCOPE}film.mp4`)).toBeUndefined();
  });

  it("Liste von der Seite: ohne Fragment gespeichert, Anmeldedaten nie", async () => {
    const caches = umgebung(async (/** @type {any} */ u) => new Response(String(u)));
    /** @type {Promise<unknown>[]} */
    const warten = [];
    const urls = [`${SCOPE}?demo#oben`, `${SCOPE}?code=abc`];
    c.behandle(
      { type: "message", data: { typ: "speichern", urls }, waitUntil: (/** @type {any} */ p) => warten.push(p) },
      1,
    );
    await Promise.all(warten);
    const speicher = caches.alle.get("app-probe-1");
    expect([...(speicher?.keys() ?? [])]).toEqual([`${SCOPE}?demo`]);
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
    await (await caches.open("app-probe-1")).put(`${SCOPE}app.css`, new Response("alt"));
    await (await caches.open("app-andere-1")).put("https://probe.example/andere/x.js", new Response("x"));
    /** @type {Promise<unknown>[]} */
    const warten = [];
    c.behandle({ type: "install", waitUntil: (/** @type {Promise<unknown>} */ p) => warten.push(p) }, 2);
    await Promise.all(warten);
    const neu = await caches.open("app-probe-2");
    expect(await (await neu.match(`${SCOPE}app.css`))?.text()).toBe(`frisch ${SCOPE}app.css`);
    expect(await neu.match(`${SCOPE}index.html`)).toBeDefined();
    expect(await neu.match("https://probe.example/andere/x.js")).toBeUndefined();
  });

  it("install holt am HTTP-Cache vorbei (sonst landet nach einem Update die alte Datei im neuen Speicher)", async () => {
    /** @type {any[]} */
    const optionen = [];
    umgebung(async (/** @type {any} */ _u, /** @type {any} */ o) => {
      optionen.push(o);
      return new Response("x");
    });
    /** @type {Promise<unknown>[]} */
    const warten = [];
    c.behandle({ type: "install", waitUntil: (/** @type {Promise<unknown>} */ p) => warten.push(p) }, 3);
    await Promise.all(warten);
    expect(optionen.length).toBeGreaterThan(0);
    expect(optionen.every((o) => o?.cache === "reload")).toBe(true);
  });

  it("activate löscht nur alte Speicher dieser App; andere Apps und Fremdes bleiben", async () => {
    const caches = umgebung(async () => new Response(""));
    for (const n of ["app-probe-1", "app-probe-2", "app-andere-1", "app-probe-x-1", "fremd"]) await caches.open(n);
    /** @type {Promise<unknown>[]} */
    const warten = [];
    /** @type {any} */ (globalThis).clients = { claim: async () => {} };
    c.behandle({ type: "activate", waitUntil: (/** @type {Promise<unknown>} */ p) => warten.push(p) }, 2);
    await Promise.all(warten);
    expect([...caches.alle.keys()].sort()).toEqual(["app-andere-1", "app-probe-2", "app-probe-x-1", "fremd"]);
  });
});
