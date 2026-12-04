/** @typedef {import("./tabelle.js").Tabelle} Tabelle */
/** @typedef {import("./tabelle.js").Zeile} Zeile */

/**
 * Tabelle im Speicher; der Stand wird (wenn möglich) unter `demo-<name>` im localStorage gemerkt.
 * @param {string} name
 * @param {Zeile[]} start
 * @returns {Tabelle}
 */
export function demoTabelle(name, start) {
  const schluessel = `demo-${name}`;
  /** @type {Zeile[]} */
  let zeilen = laden() ?? structuredClone(start);
  const hoerer = new Set();

  function laden() {
    try {
      const wert = JSON.parse(localStorage.getItem(schluessel) ?? "null");
      return Array.isArray(wert) ? wert : null;
    } catch {
      return null;
    }
  }
  function sichern() {
    try {
      localStorage.setItem(schluessel, JSON.stringify(zeilen));
    } catch {}
  }
  const kopie = () => structuredClone(zeilen);
  function geaendert() {
    sichern();
    for (const cb of hoerer) cb(kopie());
  }

  return {
    async liste() {
      return kopie();
    },
    abo(cb) {
      hoerer.add(cb);
      cb(kopie());
      return () => hoerer.delete(cb);
    },
    async anlegen(w) {
      const zeile = { id: crypto.randomUUID(), erstellt_am: new Date().toISOString(), ...w };
      zeilen.push(zeile);
      geaendert();
      return structuredClone(zeile);
    },
    async aendern(id, w) {
      const zeile = zeilen.find((z) => z.id === id);
      if (!zeile) throw new Error(`Zeile ${id} fehlt`);
      Object.assign(zeile, w);
      geaendert();
      return structuredClone(zeile);
    },
    async loeschen(id) {
      zeilen = zeilen.filter((z) => z.id !== id);
      geaendert();
    },
  };
}
