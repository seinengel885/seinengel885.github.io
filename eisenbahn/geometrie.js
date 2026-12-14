/* Lage der Gleise im Spielfeld: Ring als Rechteck mit runden Ecken, Stumpfgleise nach innen versetzt. */
import { RING, UEBERGANG, weiche } from "./welt.js";

export const BREITE = 340;
const BREIT = 280;
const RADIUS = 60;
const LINKS = (BREITE - BREIT) / 2;
const OBEN = 30;
const ECKE = (Math.PI / 2) * RADIUS;
const WAAGRECHT = BREIT - 2 * RADIUS;
/** Aus der Ringlänge folgt die Höhe. */
const SENKRECHT = RING / 2 - WAAGRECHT - 2 * ECKE;
export const HOEHE = SENKRECHT + 2 * RADIUS + 2 * OBEN;

/** @typedef {{ x: number, y: number, dx: number, dy: number }} Punkt Ort und Fahrtrichtung im Uhrzeigersinn */

/** @param {number} cx @param {number} cy @param {number} start Startwinkel @param {number} weg @returns {Punkt} */
function bogen(cx, cy, start, weg) {
  const w = start + weg / RADIUS;
  return { x: cx + RADIUS * Math.cos(w), y: cy + RADIUS * Math.sin(w), dx: -Math.sin(w), dy: Math.cos(w) };
}

const x0 = LINKS + RADIUS;
const x1 = LINKS + BREIT - RADIUS;
const y0 = OBEN + RADIUS;
const y1 = OBEN + RADIUS + SENKRECHT;
/** @type {[number, (w: number) => Punkt][]} Abschnitte im Uhrzeigersinn, beginnend oben links */
const ABSCHNITTE = [
  [WAAGRECHT, (w) => ({ x: x0 + w, y: OBEN, dx: 1, dy: 0 })],
  [ECKE, (w) => bogen(x1, y0, -Math.PI / 2, w)],
  [SENKRECHT, (w) => ({ x: LINKS + BREIT, y: y0 + w, dx: 0, dy: 1 })],
  [ECKE, (w) => bogen(x1, y1, 0, w)],
  [WAAGRECHT, (w) => ({ x: x1 - w, y: y1 + RADIUS, dx: -1, dy: 0 })],
  [ECKE, (w) => bogen(x0, y1, Math.PI / 2, w)],
  [SENKRECHT, (w) => ({ x: LINKS, y: y1 - w, dx: 0, dy: -1 })],
  [ECKE, (w) => bogen(x0, y0, Math.PI, w)],
];

/** @param {number} s Ringposition @returns {Punkt} */
export function punkt(s) {
  let rest = ((s % RING) + RING) % RING;
  for (const [laenge, lage] of ABSCHNITTE) {
    if (rest <= laenge) return lage(rest);
    rest -= laenge;
  }
  return ABSCHNITTE[0][1](0);
}

/** Punkt, um `tiefe` vom Ring nach innen versetzt. @param {number} s @param {number} tiefe @returns {Punkt} */
export function innen(s, tiefe) {
  const p = punkt(s);
  return { x: p.x - p.dy * tiefe, y: p.y + p.dx * tiefe, dx: p.dx, dy: p.dy };
}

/** Schrittweite entlang des Rings beim Vermessen der Stumpfgleise. */
const FEIN = 0.5;
/** Länge, bis zu der ein Stumpfgleis vermessen wird (längstes Gleis samt Prellbock und Reserve). */
const LAENGSTES = 160;

/** @type {Map<string, Punkt[]>} je `ort:gleis` Punkte im Abstand FEIN entlang der Gleislänge */
const vermessen = new Map();

/**
 * Stumpfgleis ab der Weiche in gleich langen Schritten: So behalten Wagen auch in Kurven ihren Abstand,
 * denn das nach innen versetzte Gleis ist dort kürzer als der Ring.
 * @param {string} ort @param {number} gleis
 */
function stumpf(ort, gleis) {
  const name = `${ort}:${gleis}`;
  let punkte = vermessen.get(name);
  if (punkte) return punkte;
  /** @param {number} zurueck Abstand zur Weiche, am Ring gemessen */
  const roh = (zurueck) => {
    const t = Math.min(1, zurueck / UEBERGANG);
    return innen(weiche(ort) - zurueck, t * t * (3 - 2 * t) * (20 + 18 * gleis));
  };
  punkte = [punkt(weiche(ort))];
  let vorher = roh(0);
  let weg = 0;
  for (let zurueck = 0.05; punkte.length * FEIN <= LAENGSTES; zurueck += 0.05) {
    const p = roh(zurueck);
    const dx = vorher.x - p.x;
    const dy = vorher.y - p.y;
    const stueck = Math.hypot(dx, dy);
    weg += stueck;
    // Richtung wie auf dem Ring: zur Weiche hin.
    while (weg >= punkte.length * FEIN) punkte.push({ x: p.x, y: p.y, dx: dx / stueck, dy: dy / stueck });
    vorher = p;
  }
  vermessen.set(name, punkte);
  return punkte;
}

/**
 * Lage im Ortsmaß: ab der Weiche (u ≥ 0) auf dem Ring, davor im Stumpfgleis `gleis`, nach Gleislänge gemessen.
 * @param {string} ort @param {number} u @param {number} gleis @returns {Punkt}
 */
export function fahrzeug(ort, u, gleis) {
  if (u >= 0) return punkt(weiche(ort) + u);
  const punkte = stumpf(ort, gleis);
  const stelle = Math.min(punkte.length - 1.001, -u / FEIN);
  const i = Math.floor(stelle);
  const a = punkte[i];
  const b = punkte[i + 1];
  const t = stelle - i;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: b.dx, dy: b.dy };
}
