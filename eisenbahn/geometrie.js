/* Lage von Fahrzeugen: hinter der Lok über die gefahrenen Stücke, in Stumpfgleisen neben der Weiche. */
import { auf, KNOTEN_RADIUS, kante, laenge, linie, punktAuf } from "./netz.js";
import { haltAm, masse, ORTE } from "./welt.js";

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

/** Abstand der Gleise nebeneinander. */
const NEBEN = 13.5;

/** @param {string} id */
const ortMit = (id) => /** @type {import("./welt.js").Ort} */ (ORTE.find((o) => o.id === id));

/** Weicher Übergang von 0 bis 1. @param {number} t */
const glatt = (t) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/** Wo das zweite und dritte Gleis eines Fächers abzweigen: Beginn und Länge des Übergangs. */
const ABZWEIG = [
  [0, 1],
  [6, 22],
  [0, 28],
];

/**
 * Stumpfgleis ab der Weiche rückwärts. `nr` zählt im Fächer von der Strecke weg.
 * @param {string} id @param {"+"|"-"} richtung @param {number} [nr]
 */
export function stumpf(id, richtung, nr = 0) {
  const name = `${id}${richtung}${nr}`;
  let l = stuempfe.get(name);
  if (l) return l;
  const ort = ortMit(id);
  const { weiche, seite, form, radius = 34 } = ort.faecher[richtung];
  const k = kante(`${ort.kante}${richtung}`);
  const ab = KNOTEN_RADIUS + weiche;
  const ende = form === undefined ? Math.min(180, ab - 20) : 180;
  /** @type {[number, number][]} */
  const erstes = [];
  for (let z = 0; z <= ende; z += 3) {
    const rampe = NEBEN * glatt(z / 22);
    if (form === undefined) {
      const p = auf(k, ab - z);
      erstes.push([p.x - p.dy * seite * rampe, p.y + p.dx * seite * rampe]);
      continue;
    }
    // Vom Weichenpunkt aus gerade zurück, im Viertelkreis zur Seite, dann wieder gerade.
    const p = auf(k, ab);
    const bogen = Math.max(0, z - form);
    const w = Math.min(bogen / radius, Math.PI / 2);
    const zurueck = Math.min(z, form) + radius * Math.sin(w);
    const rest = Math.max(0, bogen - (radius * Math.PI) / 2);
    const quer = seite * (radius * (1 - Math.cos(w)) + rest + rampe * (form > 0 ? 1 - w / (Math.PI / 2) : 0));
    erstes.push([p.x - p.dx * zurueck - p.dy * quer, p.y - p.dy * zurueck + p.dx * quer]);
  }
  // Die weiteren Gleise laufen neben dem ersten her, zur Feldseite der Kurve versetzt.
  const [beginn, lang] = ABZWEIG[nr];
  let punkte = erstes.map(([x, y], i) => {
    if (!nr) return /** @type {[number, number]} */ ([x, y]);
    const [ax, ay] = erstes[Math.max(0, i - 1)];
    const [bx, by] = erstes[Math.min(erstes.length - 1, i + 1)];
    const g = Math.hypot(bx - ax, by - ay) || 1;
    const v = -seite * nr * NEBEN * glatt((i * 3 - beginn) / lang);
    return /** @type {[number, number]} */ ([x - ((by - ay) / g) * v, y + ((bx - ax) / g) * v]);
  });
  for (let n = 0; n < 12; n++) {
    punkte = punkte.map(([x, y], i) => {
      if (!i || i === punkte.length - 1) return [x, y];
      const [ax, ay] = punkte[i - 1];
      const [bx, by] = punkte[i + 1];
      return [(ax + 2 * x + bx) / 4, (ay + 2 * y + by) / 4];
    });
  }
  l = linie(punkte);
  stuempfe.set(name, l);
  return l;
}

/**
 * Lage im Ortsmaß `u` (Abstand zur Weiche): ab der Weiche auf der Strecke, davor (negativ) im Stumpfgleis,
 * nach dessen eigener Länge gemessen, damit die Wagen Abstand halten. Richtung immer die der Fahrt.
 * @param {string} id @param {number} u @param {"+"|"-"} richtung @param {number} [nr] @returns {Punkt}
 */
export function fahrzeug(id, u, richtung, nr = 0) {
  if (u >= 0) return punktAuf(`${ortMit(id).kante}${richtung}`, masse(id, richtung).weiche + u);
  const p = auf(stumpf(id, richtung, nr), -u);
  return { x: p.x, y: p.y, dx: -p.dx, dy: -p.dy };
}

/**
 * Pfeil für die Fahrtrichtung am Ort, so wie sie auf dem Schirm am Halt aussieht.
 * @param {string} id @param {"+"|"-"} richtung @returns {"↑"|"↓"|"←"|"→"}
 */
export function richtungsPfeil(id, richtung) {
  const ort = ortMit(id);
  const { dx, dy } = punktAuf(`${ort.kante}${richtung}`, haltAm(ort, richtung));
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "→" : "←";
  return dy > 0 ? "↓" : "↑";
}
