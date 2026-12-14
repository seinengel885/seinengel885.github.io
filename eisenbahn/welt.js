/* Feste Werte der Welt und die gemeinsamen Typen. Längen in Gleiseinheiten; ein Fahrzeug ist WAGEN_LAENGE lang.
   Das Netz ist ein Ring. Jeder Ort hat eine Weiche, davor (gegen den Uhrzeigersinn) seine Stumpfgleise. */

/** @typedef {"P"|"K"|"H"|"C"} Ware Personen, Korn, Holz, Kohle; zugleich der Wagentyp */
/** @typedef {{ von: string, nach: string, ware: Ware }} Fracht */
/**
 * Ladestand `anteil` von 0 bis 1. `menge` und `wert` stehen ab Beginn des Entladens fest.
 * @typedef {Fracht & { seit: number, anteil: number, menge?: number, wert?: number }} Ladung
 */
/** @typedef {{ id: number, typ: Ware, ladung: Ladung|null }} Wagen */
/** @typedef {{ art: "ab"|"an", gleis: number, anzahl: number, zurueck: boolean }} Manoever */
/** @typedef {{ wagen: number[], s: number, u: number, ort: string|null, ziel: string|null, manoever: Manoever|null }} Zug */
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

export const RING = 1280;
export const WAGEN_LAENGE = 16;
/** Lok-Position hinter der Weiche (im Ortsmaß `u`), wenn der Zug am Ort steht. */
export const HALT = 100;
/** Kurve von der Weiche bis zum ersten Stellplatz. */
export const UEBERGANG = 20;

export const ORTE = [
  { id: "stadt", kurz: "Stadt", name: "Stadt", gleise: 1 },
  { id: "forst", kurz: "Forst", name: "Forst", gleise: 1 },
  { id: "rangier", kurz: "Rangier", name: "Rangierbahnhof", gleise: 2 },
  { id: "dorf", kurz: "Dorf", name: "Dorf", gleise: 1 },
  { id: "zeche", kurz: "Zeche", name: "Zeche", gleise: 1 },
  { id: "saege", kurz: "Säge", name: "Sägewerk", gleise: 1 },
];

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
/** Ringposition der Weiche. @param {string} ort */
export const weiche = (ort) => ((ortNummer(ort) + 0.5) * RING) / ORTE.length - HALT / 2;
/** Ringposition der Lok, wenn sie am Ort steht. @param {string} ort */
export const haltepunkt = (ort) => weiche(ort) + HALT;

/** Stellplätze eines Stumpfgleises. @param {Spiel} z @param {string} ort */
export const plaetze = (z, ort) => (ort === "rangier" ? 3 : 2) + z.stufe;
/** Ortsmaß am Prellbock. @param {Spiel} z @param {string} ort */
export const prellbock = (z, ort) => -(UEBERGANG + plaetze(z, ort) * WAGEN_LAENGE);
