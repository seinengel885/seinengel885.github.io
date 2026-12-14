/* Feste Werte der Welt und die gemeinsamen Typen. Längen in Gleiseinheiten; ein Fahrzeug ist WAGEN_LAENGE lang.
   Jeder Ort liegt an einer Kante des Netzes; seine Stumpfgleise zweigen je in eine feste Fahrtrichtung ab. */

import { laenge } from "./netz.js";

/** @typedef {"P"|"K"|"H"|"C"} Ware Personen, Korn, Holz, Kohle; zugleich der Wagentyp */
/** @typedef {{ von: string, nach: string, ware: Ware }} Fracht */
/**
 * Ladestand `anteil` von 0 bis 1. `menge` und `wert` stehen ab Beginn des Entladens fest.
 * @typedef {Fracht & { seit: number, anteil: number, menge?: number, wert?: number }} Ladung
 */
/** @typedef {{ id: number, typ: Ware, ladung: Ladung|null }} Wagen */
/** @typedef {{ art: "ab"|"an", gleis: number, anzahl: number, zurueck: boolean }} Manoever */
/**
 * `spur` sind die befahrenen Stücke, `w` der Weg der Lok im letzten; `u` ist ihr Abstand zur Weiche beim Rangieren.
 * @typedef {{ wagen: number[], spur: string[], w: number, u: number, ort: string|null, fahrt: "voll"|"stopp",
 *   pfeil: "links"|"rechts"|null, manoever: Manoever|null }} Zug
 */
/**
 * Maße eines Orts: `weiche` ab Anfang des Kantenkerns, `halt` der Lok hinter der Weiche, `vorlauf` vom Weichenpunkt
 * bis zum ersten Stellplatz, `tiefe` Abstand des Stumpfgleises vom Streckengleis. Mit `bogen` (Radius) biegt es
 * stattdessen im rechten Winkel ab.
 * @typedef {{ weiche: number, halt: number, vorlauf: number, tiefe: number, bogen?: number }} Masse
 */
/** @typedef {{ id: string, kurz: string, name: string, kante: string, gleise: ("+"|"-")[], masse?: Masse }} Ort */
/**
 * @typedef {object} Spiel
 * @property {Zug} zug
 * @property {Record<number, Wagen>} wagen
 * @property {Record<string, number[]>} gleise je `ort:nr`, vom Prellbock zur Weiche
 * @property {Fracht[]} warten
 * @property {number[]} takt Sekunden bis zur nächsten Fracht je Strecke
 * @property {Record<string, number>} geliefert Wagenladungen je Ort
 * @property {number} zeit
 * @property {number} geld
 * @property {number} kraft höchste Wagenzahl der Lok
 * @property {number} tempo gekaufte Tempo-Stufen
 * @property {number} stufe gekaufte Verlängerungen der Stumpfgleise
 * @property {boolean} zeche
 * @property {boolean} [flaute] keine neue Nachfrage (Tests)
 */

export const WAGEN_LAENGE = 16;
/** Lok-Position hinter der Weiche (im Ortsmaß `u`), wenn der Zug zum Rangieren am Ort steht. */
export const HALT = 100;
/** Weiche jedes Orts, gemessen ab Anfang des Kantenkerns in Gleisrichtung. */
export const SW = 104;
/** Kurve von der Weiche bis zum ersten Stellplatz. */
export const UEBERGANG = 20;
/** @type {Masse} */
const MASSE = { weiche: SW, halt: HALT, vorlauf: UEBERGANG, tiefe: 22 };

export const ORTE = /** @type {Ort[]} */ ([
  { id: "stadt", kurz: "Stadt", name: "Stadt", kante: "NW", gleise: ["+"] },
  { id: "forst", kurz: "Forst", name: "Forst", kante: "SW", gleise: ["-"] },
  { id: "rangier", kurz: "Rangier", name: "Rangierbahnhof", kante: "N", gleise: ["+", "-"] },
  // Weiche hinter der Kurve, das Stumpfgleis biegt nach oben ab.
  {
    id: "dorf",
    kurz: "Dorf",
    name: "Dorf",
    kante: "SO",
    gleise: ["+"],
    masse: { weiche: 120, halt: 100, vorlauf: 20, tiefe: 22, bogen: 30 },
  },
  // Das Stumpfgleis biegt vom Arm nach unten ab.
  {
    id: "zeche",
    kurz: "Zeche",
    name: "Zeche",
    kante: "W",
    gleise: ["+"],
    masse: { weiche: 70, halt: 100, vorlauf: 20, tiefe: 22, bogen: 30 },
  },
  { id: "saege", kurz: "Säge", name: "Sägewerk", kante: "NO", gleise: ["+"] },
]);

/** @type {Record<Ware, { name: string, kurz: string, lohn: number, dauer: number }>} */
export const WAREN = {
  P: { name: "Fahrgäste", kurz: "Gäste", lohn: 10, dauer: 2 },
  K: { name: "Korn", kurz: "Korn", lohn: 20, dauer: 6 },
  H: { name: "Holz", kurz: "Holz", lohn: 35, dauer: 12 },
  C: { name: "Kohle", kurz: "Kohle", lohn: 60, dauer: 20 },
};

/** Strecken mit Abstand der Nachfrage in Sekunden. */
export const STRECKEN = /** @type {(Fracht & { takt: number })[]} */ ([
  { von: "stadt", nach: "dorf", ware: "P", takt: 22 },
  { von: "dorf", nach: "stadt", ware: "P", takt: 24 },
  { von: "saege", nach: "stadt", ware: "P", takt: 60 },
  { von: "dorf", nach: "stadt", ware: "K", takt: 30 },
  { von: "forst", nach: "saege", ware: "H", takt: 34 },
  { von: "zeche", nach: "saege", ware: "C", takt: 48 },
  { von: "zeche", nach: "stadt", ware: "C", takt: 56 },
  { von: "stadt", nach: "saege", ware: "P", takt: 60 },
]);

export const MAX_WARTEN = 4;
/** Sekunden ab dem Beladen, in denen es den Eilzuschlag gibt. */
export const EILZEIT = 90;
export const MAX_KRAFT = 5;
export const MAX_STUFE = 2;

/** @param {string} ort */
export const ortNummer = (ort) => ORTE.findIndex((o) => o.id === ort);
/** @param {string} ort @returns {Masse} */
export const masse = (ort) => ORTE[ortNummer(ort)].masse ?? MASSE;
/**
 * Wo die Lok in Fahrtrichtung `richtung` am Ort hält (Weg im Kantenkern). Gibt es dafür ein Gleis, steht der Zug
 * zum Rangieren hinter der Weiche, sonst in Gegenrichtung am selben Bahnsteig.
 * @param {Ort} ort @param {"+"|"-"} richtung
 */
export const haltAm = (ort, richtung) => {
  const { weiche, halt } = masse(ort.id);
  return ort.gleise.includes(richtung) ? weiche + halt : laenge(`${ort.kante}+`) - weiche - 10;
};

/** Ist der Ort befahrbar? @param {Spiel} z @param {string} ort */
export const offen = (z, ort) => ort !== "zeche" || z.zeche;

/** Stelle jedes Orts im Feld: Bild und Schild. */
export const PLATZ = /** @type {Record<string, [number, number]>} */ ({
  stadt: [90, 80],
  forst: [92, 455],
  rangier: [188, 205],
  dorf: [284, 322],
  zeche: [166, 318],
  saege: [312, 96],
});

/** Maß für die Bezahlung, getrennt von der Zeichnung: Ein verschobenes Bild ändert keinen Lohn. */
const LAGE = /** @type {Record<string, [number, number]>} */ ({
  stadt: [90, 80],
  forst: [92, 455],
  rangier: [188, 205],
  dorf: [284, 322],
  zeche: [166, 318],
  saege: [312, 96],
});

/** Abstand zweier Orte in Stufen von 1 (nah) bis 4. @param {string} a @param {string} b */
export function entfernung(a, b) {
  const weg = Math.abs(LAGE[a][0] - LAGE[b][0]) + Math.abs(LAGE[a][1] - LAGE[b][1]);
  return Math.min(4, Math.max(1, Math.round(weg / 130)));
}

/** Stellplätze eines Stumpfgleises. @param {Spiel} z @param {string} ort */
export const plaetze = (z, ort) => (ort === "rangier" ? 3 : 2) + z.stufe;
/** Ortsmaß am Prellbock. @param {Spiel} z @param {string} ort */
export const prellbock = (z, ort) => -(masse(ort).vorlauf + plaetze(z, ort) * WAGEN_LAENGE);
