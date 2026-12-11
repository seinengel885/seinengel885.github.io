/**
 * Lokaler Speicher (IndexedDB): zuletzt bekannte Zeilen und Warteschlange offener Änderungen.
 * @typedef {import("./abgleich.js").Zeile} Zeile
 * @typedef {import("./abgleich.js").Auftrag} Auftrag
 * @typedef {Auftrag & { nr: number, tabelle: string }} Eintrag
 * @typedef {{
 *   zeilen(tabelle: string): Promise<Zeile[]>,
 *   setzeZeilen(tabelle: string, zeilen: Zeile[]): Promise<void>,
 *   setzeZeile(tabelle: string, zeile: Zeile): Promise<void>,
 *   entferneZeile(tabelle: string, id: string): Promise<void>,
 *   einreihen(tabelle: string, auftrag: Auftrag): Promise<void>,
 *   warteschlange(tabelle?: string): Promise<Eintrag[]>,
 *   erledigt(nrs: number[]): Promise<void>,
 *   leeren(): Promise<void>,
 * }} Lokal
 */

/** Promise zu einem IDB-Request. */
const antwort = (/** @type {IDBRequest} */ r) =>
  new Promise((ok, fehler) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(r.error);
  });

/** Promise, das mit dem Abschluss der Transaktion erfüllt wird. */
const fertig = (/** @type {IDBTransaction} */ t) =>
  new Promise((/** @type {(v?: any) => void} */ ok, fehler) => {
    t.oncomplete = () => ok();
    t.onerror = () => fehler(t.error);
    t.onabort = () => fehler(t.error);
  });

/**
 * Öffnet (und legt bei Bedarf an) den lokalen Speicher einer App.
 * @param {string} name App-Präfix; die Datenbank heißt `haus-<name>`
 * @returns {Promise<Lokal>}
 */
export async function oeffneLokal(name) {
  const anfrage = indexedDB.open(`haus-${name}`, 1);
  anfrage.onupgradeneeded = () => {
    const neu = anfrage.result;
    neu.createObjectStore("zeilen", { keyPath: ["tabelle", "id"] }).createIndex("tabelle", "tabelle");
    neu.createObjectStore("warteschlange", { keyPath: "nr", autoIncrement: true }).createIndex("tabelle", "tabelle");
  };
  const db = /** @type {IDBDatabase} */ (await antwort(anfrage));

  /** Führt `f` in einer Transaktion aus und wartet auf deren Abschluss. */
  const tx = async (
    /** @type {("zeilen"|"warteschlange")[]} */ speicher,
    /** @type {IDBTransactionMode} */ modus,
    /** @type {(t: IDBTransaction) => any} */ f,
  ) => {
    const t = db.transaction(speicher, modus);
    const ende = fertig(t);
    const wert = f(t);
    await ende;
    return wert instanceof IDBRequest ? wert.result : wert;
  };

  const zeilenVon = (/** @type {string} */ tabelle) => IDBKeyRange.only(tabelle);

  return {
    zeilen: (tabelle) =>
      tx(["zeilen"], "readonly", (t) => t.objectStore("zeilen").index("tabelle").getAll(zeilenVon(tabelle))).then(
        (liste) => liste.map((/** @type {any} */ { tabelle: _t, ...zeile }) => zeile),
      ),
    setzeZeilen: (tabelle, zeilen) =>
      tx(["zeilen"], "readwrite", (t) => {
        const s = t.objectStore("zeilen");
        // Schlüssel sind [tabelle, id]; ein Array sortiert hinter jedem String, also deckt der Bereich alle ids ab.
        s.delete(IDBKeyRange.bound([tabelle], [tabelle, []]));
        for (const z of zeilen) s.put({ ...z, tabelle });
      }),
    setzeZeile: (tabelle, zeile) =>
      tx(["zeilen"], "readwrite", (t) => t.objectStore("zeilen").put({ ...zeile, tabelle })),
    entferneZeile: (tabelle, id) => tx(["zeilen"], "readwrite", (t) => t.objectStore("zeilen").delete([tabelle, id])),
    einreihen: (tabelle, auftrag) =>
      tx(["warteschlange"], "readwrite", (t) => t.objectStore("warteschlange").add({ ...auftrag, tabelle })),
    warteschlange: (tabelle) =>
      tx(["warteschlange"], "readonly", (t) => {
        const s = t.objectStore("warteschlange");
        return tabelle === undefined ? s.getAll() : s.index("tabelle").getAll(zeilenVon(tabelle));
      }).then((liste) => liste.sort((/** @type {Eintrag} */ a, /** @type {Eintrag} */ b) => a.nr - b.nr)),
    erledigt: (nrs) =>
      tx(["warteschlange"], "readwrite", (t) => {
        for (const nr of nrs) t.objectStore("warteschlange").delete(nr);
      }),
    leeren: () =>
      tx(["zeilen", "warteschlange"], "readwrite", (t) => {
        t.objectStore("zeilen").clear();
        t.objectStore("warteschlange").clear();
      }),
  };
}
