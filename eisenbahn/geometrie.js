/* Lage von Fahrzeugen: hinter der Lok über die gefahrenen Stücke, in Stumpfgleisen neben der Weiche. */
import { auf, KNOTEN_RADIUS, kante, laenge, linie, punktAuf } from "./netz.js";
import { ORTE, SW, UEBERGANG } from "./welt.js";

export { BREITE, HOEHE, punktAuf } from "./netz.js";

/** @typedef {import("./netz.js").Punkt} Punkt */

/** Lage `d` hinter der Lok. @param {{ spur: string[], w: number }} zug @param {number} d @returns {Punkt} */
export function lageHinten(zug, d) {
  let i = zug.spur.length - 1;
  let s = zug.w - d;
  while (s < 0 && i > 0) s += laenge(zug.spur[--i]);
  return punktAuf(zug.spur[i], s);
}

/** Abstand der Stumpfgleise vom Streckengleis. */
const SEITE = 22;

/** @type {Map<string, import("./netz.js").Linie>} */
const stuempfe = new Map();

/** @param {string} id */
const ortMit = (id) => /** @type {import("./welt.js").Ort} */ (ORTE.find((o) => o.id === id));

/** Stumpfgleis ab der Weiche rückwärts, zur Feldmitte hin versetzt. @param {string} id @param {number} gleis */
function stumpf(id, gleis) {
  const name = `${id}:${gleis}`;
  let l = stuempfe.get(name);
  if (l) return l;
  const ort = ortMit(id);
  const richtung = ort.gleise[gleis];
  // Außen gegen den Uhrzeigersinn liegt das Feldinnere links, sonst rechts.
  const seite = ort.kante.length > 1 && richtung === "-" ? -1 : 1;
  /** @type {[number, number][]} */
  const punkte = [];
  for (let zurueck = 0; zurueck <= KNOTEN_RADIUS + SW; zurueck += 0.5) {
    const p = auf(kante(`${ort.kante}${richtung}`), KNOTEN_RADIUS + SW - zurueck);
    const t = Math.min(1, zurueck / UEBERGANG);
    const tiefe = seite * SEITE * t * t * (3 - 2 * t);
    punkte.push([p.x - p.dy * tiefe, p.y + p.dx * tiefe]);
  }
  l = linie(punkte);
  stuempfe.set(name, l);
  return l;
}

/**
 * Lage im Ortsmaß `u` (Abstand zur Weiche): ab der Weiche auf der Strecke, davor (negativ) im Stumpfgleis,
 * nach dessen eigener Länge gemessen, damit die Wagen Abstand halten. Richtung immer die der Fahrt.
 * @param {string} id @param {number} u @param {number} gleis @returns {Punkt}
 */
export function fahrzeug(id, u, gleis) {
  const ort = ortMit(id);
  if (u >= 0) return punktAuf(`${ort.kante}${ort.gleise[gleis]}`, SW + u);
  const p = auf(stumpf(id, gleis), -u);
  return { x: p.x, y: p.y, dx: -p.dx, dy: -p.dy };
}
