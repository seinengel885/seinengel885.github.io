/* Lage von Fahrzeugen: hinter der Lok über die gefahrenen Stücke, in Stumpfgleisen neben der Weiche. */
import { auf, KNOTEN_RADIUS, kante, laenge, linie, punktAuf } from "./netz.js";
import { masse, ORTE, WAGEN_LAENGE } from "./welt.js";

export { BREITE, HOEHE, punktAuf } from "./netz.js";

/** @typedef {import("./netz.js").Punkt} Punkt */

/** Lage `d` hinter der Lok. @param {{ spur: string[], w: number }} zug @param {number} d @returns {Punkt} */
export function lageHinten(zug, d) {
  let i = zug.spur.length - 1;
  let s = zug.w - d;
  while (s < 0 && i > 0) s += laenge(zug.spur[--i]);
  return punktAuf(zug.spur[i], s);
}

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
  const { weiche, vorlauf, tiefe, bogen } = masse(id);
  const k = kante(`${ort.kante}${richtung}`);
  const ab = KNOTEN_RADIUS + weiche;
  for (let zurueck = 0; zurueck <= Math.max(ab, vorlauf + 6 * WAGEN_LAENGE); zurueck += 0.5) {
    if (bogen) {
      punkte.push(abgebogen(auf(k, ab), seite, bogen, zurueck));
      continue;
    }
    // Reicht das Stumpfgleis über den Anfang der Kante hinaus, läuft es gerade weiter.
    const p = auf(k, ab - zurueck);
    const ueber = Math.min(0, ab - zurueck);
    const t = Math.min(1, zurueck / vorlauf);
    const quer = seite * tiefe * t * t * (3 - 2 * t);
    punkte.push([p.x + p.dx * ueber - p.dy * quer, p.y + p.dy * ueber + p.dx * quer]);
  }
  l = linie(punkte);
  stuempfe.set(name, l);
  return l;
}

/**
 * Stumpfgleis, das vom Weichenpunkt `p` rückwärts im Viertelkreis abbiegt und dann gerade wegführt.
 * @param {Punkt} p @param {number} seite @param {number} radius @param {number} weg @returns {[number, number]}
 */
function abgebogen(p, seite, radius, weg) {
  const w = Math.min(weg / radius, Math.PI / 2);
  const zurueck = radius * Math.sin(w);
  const quer = seite * (radius * (1 - Math.cos(w)) + Math.max(0, weg - (radius * Math.PI) / 2));
  return [p.x - p.dx * zurueck - p.dy * quer, p.y - p.dy * zurueck + p.dx * quer];
}

/**
 * Lage im Ortsmaß `u` (Abstand zur Weiche): ab der Weiche auf der Strecke, davor (negativ) im Stumpfgleis,
 * nach dessen eigener Länge gemessen, damit die Wagen Abstand halten. Richtung immer die der Fahrt.
 * @param {string} id @param {number} u @param {number} gleis @returns {Punkt}
 */
export function fahrzeug(id, u, gleis) {
  const ort = ortMit(id);
  if (u >= 0) return punktAuf(`${ort.kante}${ort.gleise[gleis]}`, masse(id).weiche + u);
  const p = auf(stumpf(id, gleis), -u);
  return { x: p.x, y: p.y, dx: -p.dx, dy: -p.dy };
}
