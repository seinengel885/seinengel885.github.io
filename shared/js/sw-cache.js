/* Offline-Speicher der App-Dateien im Service Worker (klassisches Skript, per importScripts geladen; Tests laden es als Modul).
   Strategie: aus dem Speicher antworten, parallel aus dem Netz erneuern. Ein Speicher je App und Version (`app-<ordner>-<nr>`):
   CacheStorage gilt für die ganze Seite, ein gemeinsamer Name ließe eine App die Dateien der anderen löschen. */
(() => {
  /** @type {any} */
  const g = globalThis;

  /**
   * Name des Speichers einer App für eine Version.
   * @param {number} nr `SITE_VERSIONEN[0].nr`
   * @param {string} ordner App-Ordner, siehe `appOrdner`
   * @returns {string}
   */
  function speicherName(nr, ordner) {
    return `app-${ordner}-${nr}`;
  }

  /**
   * App-Ordner aus dem Scope des Service Workers (letzter Pfadteil); Scope an der Wurzel → `start`.
   * @param {string} scope absolut
   * @returns {string}
   */
  function appOrdner(scope) {
    return new URL(scope).pathname.split("/").filter(Boolean).at(-1) ?? "start";
  }

  /**
   * Speichername dieser App.
   * @param {number} nr
   * @returns {string}
   */
  function eigenerName(nr) {
    return speicherName(nr, appOrdner(g.registration.scope));
  }

  /**
   * Darf die Antwort gespeichert werden? Nur GET, nur gleiche Herkunft wie der Scope, nie Supabase, nie mit Anmeldedaten.
   * @param {string} url
   * @param {string} scope Scope des Service Workers (absolut)
   * @param {string} [methode]
   * @returns {boolean}
   */
  function sollSpeichern(url, scope, methode = "GET") {
    if (methode !== "GET") return false;
    try {
      const ziel = new URL(url);
      if (ziel.hostname.endsWith(".supabase.co")) return false;
      // Rückkehr aus der Anmeldung trägt Code bzw. Token in der Adresse: nie speichern.
      if (ziel.searchParams.has("code") || ziel.hash.includes("access_token")) return false;
      return ziel.origin === new URL(scope).origin;
    } catch {
      return false;
    }
  }

  /**
   * Holt aus dem Netz und legt gute Antworten in den Speicher; Fehler beim Speichern ändern die Antwort nicht.
   * @param {any} speicher
   * @param {any} anfrage Request oder URL
   * @returns {Promise<Response>}
   */
  async function holeUndSpeichere(speicher, anfrage) {
    // Listen (install, Seite) am HTTP-Cache vorbei holen: sonst kann nach einem Update die alte Datei im neuen Speicher landen.
    const antwort = await (typeof anfrage === "string" ? g.fetch(anfrage, { cache: "reload" }) : g.fetch(anfrage));
    // Nur vollständige Antworten (keine Teilantworten, put wirft bei 206); umgeleitete nicht, Navigationen dürfen
    // sie nicht aus dem Speicher bekommen.
    const teil = typeof anfrage !== "string" && anfrage.headers?.has("range");
    if (antwort.status === 200 && !antwort.redirected && !teil) {
      try {
        await speicher.put(anfrage, antwort.clone());
      } catch (fehler) {
        console.warn("Nicht gespeichert:", fehler); // z. B. Speicherplatz voll: Antwort gilt trotzdem
      }
    }
    return antwort;
  }

  /**
   * Antwort für einen Abruf: Treffer sofort (Netz erneuert im Hintergrund), sonst Netz; Navigation offline → index.html.
   * @param {any} ereignis FetchEvent
   * @param {number} nr
   * @returns {Promise<Response>}
   */
  async function antworte(ereignis, nr) {
    const anfrage = ereignis.request;
    const speicher = await g.caches.open(eigenerName(nr));
    const treffer = await speicher.match(anfrage);
    const netz = holeUndSpeichere(speicher, anfrage);
    if (treffer) {
      ereignis.waitUntil(netz.catch(() => {}));
      return treffer;
    }
    try {
      return await netz;
    } catch (fehler) {
      const start =
        anfrage.mode === "navigate" && (await speicher.match(new URL("index.html", g.registration.scope).href));
      if (start) return start;
      throw fehler;
    }
  }

  /**
   * Legt eine Liste von Adressen in den Speicher (z. B. alles, was die Seite vor der Übernahme schon geladen hat).
   * Fehler einzelner Adressen bleiben folgenlos.
   * @param {unknown} urls
   * @param {number} nr
   * @returns {Promise<unknown>}
   */
  async function speichereListe(urls, nr) {
    if (!Array.isArray(urls)) return;
    const scope = g.registration.scope;
    const speicher = await g.caches.open(eigenerName(nr));
    const erlaubt = urls.filter((u) => typeof u === "string" && sollSpeichern(u, scope)).map((u) => u.split("#")[0]);
    return Promise.allSettled(erlaubt.map((u) => holeUndSpeichere(speicher, u)));
  }

  /**
   * Namen der Speicher älterer Versionen dieser App.
   * @param {number} nr
   * @returns {Promise<string[]>}
   */
  async function alteSpeicher(nr) {
    const namen = /** @type {string[]} */ (await g.caches.keys());
    const praefix = `app-${appOrdner(g.registration.scope)}-`;
    // Nur genau `<praefix><zahl>`: der Speicher von App `a-b` beginnt auch mit `app-a-`.
    return namen.filter((n) => n.startsWith(praefix) && /^\d+$/.test(n.slice(praefix.length)) && n !== eigenerName(nr));
  }

  /**
   * Füllt den Speicher einer neuen Version: index.html und alles, was ältere Versionen hatten, frisch aus dem Netz.
   * Sonst fehlten nach einem Update die Dateien, die die Seite noch aus dem alten Speicher bekam.
   * @param {number} nr
   */
  async function fuelle(nr) {
    const urls = [new URL("index.html", g.registration.scope).href];
    for (const name of await alteSpeicher(nr)) {
      const alt = await g.caches.open(name);
      urls.push(...(await alt.keys()).map((/** @type {{ url: string }} */ r) => r.url));
    }
    return speichereListe([...new Set(urls)], nr);
  }

  /** @param {number} nr */
  async function loescheAlte(nr) {
    await Promise.all((await alteSpeicher(nr)).map((n) => g.caches.delete(n)));
  }

  /**
   * Behandelt die Ereignisse des Service Workers: install, activate, fetch, message (`{ typ: "speichern", urls }`).
   * @param {any} ereignis
   * @param {number} nr `SITE_VERSIONEN[0].nr`
   * @returns {void}
   */
  function behandle(ereignis, nr) {
    if (ereignis.type === "install") {
      g.skipWaiting?.();
      ereignis.waitUntil(fuelle(nr));
    } else if (ereignis.type === "activate") {
      ereignis.waitUntil(loescheAlte(nr).then(() => g.clients.claim()));
    } else if (ereignis.type === "message" && ereignis.data?.typ === "speichern") {
      ereignis.waitUntil(speichereListe(ereignis.data.urls, nr));
    } else if (
      ereignis.type === "fetch" &&
      // Ausdrücklich frisch angefragt (z. B. Versionsprüfung der Fußzeile): direkt ins Netz.
      !["no-store", "reload"].includes(ereignis.request.cache) &&
      sollSpeichern(ereignis.request.url, g.registration.scope, ereignis.request.method)
    ) {
      ereignis.respondWith(antworte(ereignis, nr));
    }
  }

  g.swCache = { speicherName, appOrdner, sollSpeichern, behandle };
})();
