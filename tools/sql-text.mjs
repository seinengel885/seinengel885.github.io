/** Gemeinsame Hilfen für die SQL-Prüfungen (Kommentare, Klammern, Schreibweise). */

/** Erste Migrationsversion, ab der die Regeln des App-Fundaments gelten. */
export const ERSTE_VERSION = 20261204000000;

/** Blendet Kommentare aus (Zeilen bleiben erhalten); Zeichenketten bleiben unberührt. */
export function ohneKommentare(/** @type {string} */ sql) {
  let aus = "";
  for (let i = 0; i < sql.length; i++) {
    if (sql[i] === "'") {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1;
      aus += sql.slice(i, j + 1);
      i = j;
    } else if (sql.startsWith("--", i)) {
      while (i < sql.length && sql[i] !== "\n") i++;
      aus += "\n";
    } else if (sql.startsWith("/*", i)) {
      const ende = sql.indexOf("*/", i + 2);
      const stueck = sql.slice(i, ende < 0 ? sql.length : ende + 2);
      aus += stueck.replace(/[^\n]/g, " ");
      i += stueck.length - 1;
    } else aus += sql[i];
  }
  return aus;
}

/** Findet den Klammerkörper ab der öffnenden Klammer an Position `von`. */
export function klammerKoerper(/** @type {string} */ s, /** @type {number} */ von) {
  let tiefe = 0;
  for (let i = von; i < s.length; i++) {
    if (s[i] === "(") tiefe++;
    else if (s[i] === ")" && --tiefe === 0) return s.slice(von + 1, i);
  }
  return s.slice(von + 1);
}

export const flach = (/** @type {string} */ s) => s.replace(/\s+/g, " ").trim().toLowerCase();
export const escRe = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

