/* `cfg` der Oberfläche ↔ Zeilen: ableiten (Lesen) und Unterschied schreiben (nur geänderte Zeilen). */

/** @typedef {import("../../shared/js/tabelle.js").Zeile} Zeile */
/** @typedef {import("../../shared/js/tabelle.js").Tabelle} Tabelle */
/** @typedef {import("./einkauf.js").Cfg} Cfg */

export const klein = (/** @type {string} */ s) => String(s).toLowerCase();
export const ohneAusruf = (/** @type {string} */ w) =>
  String(w).replace(/!$/, "");
const gleich = (/** @type {string[]} */ a, /** @type {string[]} */ b) =>
  [...(a ?? [])].sort().join("|") === [...(b ?? [])].sort().join("|");

/**
 * Leitet `cfg` aus den Zeilen ab; doppelte Schlüssel zählen einmal (die ältere Zeile).
 * @param {Record<string, Zeile[]>} t Zeilen je Tabelle
 * @returns {Cfg}
 */
export function ableiten(t) {
  /** @type {Cfg} */
  const cfg = {
    merk: {},
    merkLb: {},
    kategorien: {},
    zuoLb: {},
    vorrat: [],
    einheiten: [],
  };
  for (const v of einmal(t.ek_vorschlaege, schluesselVorschlag)) {
    (cfg.merk[v.kategorie] ??= []).push(v.name);
    if (v.logos?.length)
      (cfg.merkLb[v.kategorie] ??= {})[klein(v.name)] = v.logos;
  }
  for (const z of einmal(t.ek_zuordnungen, schluesselZuordnung)) {
    (cfg.kategorien[z.kategorie] ??= []).push(z.wort + (z.fest ? "!" : ""));
    if (z.logos?.length) (cfg.zuoLb[z.kategorie] ??= {})[z.wort] = z.logos;
  }
  cfg.vorrat = einmal(t.ek_vorrat, (z) => z.wort).map((z) => z.wort);
  cfg.einheiten = einmal(t.ek_einheiten, (z) => z.wort).map((z) => z.wort);
  return cfg;
}

export const schluesselVorschlag = (/** @type {any} */ v) =>
  `${v.kategorie}\u0000${klein(v.name)}`;
export const schluesselZuordnung = (/** @type {any} */ z) =>
  `${z.kategorie}\u0000${ohneAusruf(z.wort)}`;

/** @param {Zeile[]} zeilen @param {(z: any) => string} schluessel */
function einmal(zeilen = [], schluessel) {
  const gesehen = new Set();
  return zeilen.filter(
    (z) => !gesehen.has(schluessel(z)) && gesehen.add(schluessel(z)),
  );
}

/**
 * Schreibt den Unterschied zwischen Zeilen und gewünschtem Stand: anlegen, ändern (nur geänderte Felder), löschen.
 * Fällt je Kategorie genau eine Zeile weg und kommt genau eine hinzu, ist das ein Umbenennen (eine Änderung).
 * @param {Tabelle} tab
 * @param {Zeile[]} zeilen
 * @param {{ kategorie?: string, [feld: string]: any }[]} sollRoh
 * @param {(z: any) => string} schluessel
 * @param {string[]} felder verglichene Felder
 * @returns {Promise<Zeile[]>} Zeilen danach
 */
export async function abgleichen(tab, zeilen, sollRoh, schluessel, felder) {
  // Doppelte Schlüssel im gewünschten Stand (z. B. „dose“ und „dose!“) zählen einmal, sonst lehnt der Server ab.
  const soll = einmal(sollRoh, schluessel);
  const ist = new Map();
  const danach = new Map(zeilen.map((z) => [z.id, z]));
  /** @type {Promise<unknown>[]} */
  const arbeit = [];
  const loeschen = (/** @type {Zeile} */ z) => {
    danach.delete(z.id);
    arbeit.push(tab.loeschen(z.id));
  };
  for (const z of zeilen) {
    if (ist.has(schluessel(z))) loeschen(z);
    else ist.set(schluessel(z), z);
  }
  const neu = soll.filter((s) => !ist.has(schluessel(s)));
  const sollSchluessel = new Set(soll.map(schluessel));
  const weg = [...ist.values()].filter(
    (z) => !sollSchluessel.has(schluessel(z)),
  );
  const aendern = (/** @type {Zeile} */ z, /** @type {any} */ s) => {
    const w = Object.fromEntries(
      felder.filter((f) => !feldGleich(z[f], s[f])).map((f) => [f, s[f]]),
    );
    if (Object.keys(w).length)
      arbeit.push(tab.aendern(z.id, w).then((n) => danach.set(z.id, n)));
  };
  for (const s of soll)
    if (ist.has(schluessel(s))) aendern(ist.get(schluessel(s)), s);
  for (const kat of new Set([...neu, ...weg].map((x) => x.kategorie))) {
    const n = neu.filter((x) => x.kategorie === kat);
    const w = weg.filter((x) => x.kategorie === kat);
    if (kat !== undefined && n.length === 1 && w.length === 1) {
      aendern(w[0], n[0]);
      neu.splice(neu.indexOf(n[0]), 1);
      weg.splice(weg.indexOf(w[0]), 1);
    }
  }
  for (const s of neu)
    arbeit.push(tab.anlegen(s).then((n) => danach.set(n.id, n)));
  for (const z of weg) loeschen(z);
  await Promise.all(arbeit);
  return [...danach.values()];
}
const feldGleich = (/** @type {any} */ a, /** @type {any} */ b) =>
  Array.isArray(a) || Array.isArray(b) ? gleich(a, b) : a === b;

/**
 * Logos in der Reihenfolge der bekannten (`bekannt`); noch nicht geladene bleiben hinten erhalten,
 * damit ein Speichern vor dem Laden der Geschäfte sie nicht löscht.
 * @param {string[]} ks
 * @param {string[]} bekannt
 * @returns {string[]}
 */
export function ordneLogos(ks, bekannt) {
  return [...bekannt.filter((k) => ks.includes(k)), ...ks.filter((k) => !bekannt.includes(k))];
}
