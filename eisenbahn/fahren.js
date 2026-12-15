/* Fahren auf dem Netz (ohne DOM): Hebel, Pfeile und Halt am nächsten Ort.
   Der Zug fährt auf der Strecke nur vorwärts; `spur` sind die befahrenen Stücke, das letzte mit der Lok. */
import { gibZurueck } from "./fracht.js";
import { abzweige, laenge, verbinder } from "./netz.js";
import { haltAm, ORTE, offen } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./netz.js").Weg} Weg */

const FAHRTEMPO = 55;
/** Anfahren und Bremsen auf der Strecke in Einheiten je Sekunde zum Quadrat. */
export const ANFAHREN = 45;
export const BREMSEN = 56;
/** Langsamstes Tempo kurz vor dem Halt, damit der Zug ihn auch erreicht. */
const SCHLEICHEN = 5;
/** Länge der Spur, die hinter der Lok gemerkt wird (längster Zug samt Reserve). */
const SPURLAENGE = 150;

/** Gerichtete Kante, auf der die Lok ist bzw. in die sie gerade einbiegt. @param {string} stueck */
const zielKante = (stueck) => stueck.slice(stueck.indexOf(">") + 1);

/** Richtungen am nächsten Knoten. @param {Spiel} z */
export const moeglich = (z) => abzweige(zielKante(z.zug.spur[z.zug.spur.length - 1]));

/** Passt den Pfeil an den nächsten Knoten an: Wo es nicht geradeaus geht, leuchtet immer einer. @param {Spiel} z */
export function stelleEin(z) {
  const wege = moeglich(z);
  if (z.zug.pfeil && !wege[z.zug.pfeil]) z.zug.pfeil = null;
  if (!z.zug.pfeil && !wege.gerade) z.zug.pfeil = "rechts";
}

/** Schaltet einen Pfeil ein oder wieder aus. @param {Spiel} z @param {"links"|"rechts"} pfeil */
export function setzePfeil(z, pfeil) {
  if (!moeglich(z)[pfeil]) return;
  z.zug.pfeil = z.zug.pfeil === pfeil ? null : pfeil;
  stelleEin(z);
}

/** @param {Spiel} z @param {"voll"|"stopp"} fahrt */
export function schalte(z, fahrt) {
  z.zug.fahrt = fahrt;
}

/** Nächster Halt auf diesem Stück vor der Lok. @param {Spiel} z @param {string} stueck @param {number} w */
function haltVoraus(z, stueck, w) {
  if (stueck.includes(">")) return null;
  const richtung = /** @type {"+"|"-"} */ (stueck.slice(-1));
  for (const ort of ORTE) {
    if (ort.kante !== stueck.slice(0, -1) || !offen(z, ort.id)) continue;
    const bei = haltAm(ort, richtung);
    if (w < bei) return { ort: ort.id, bei };
  }
  return null;
}

/** Stück, das auf `stueck` folgt. @param {string} stueck @param {Weg|null} pfeil */
function folge(stueck, pfeil) {
  if (stueck.includes(">")) return zielKante(stueck);
  const wege = abzweige(stueck);
  const weiter = (pfeil && wege[pfeil]) || wege.gerade || wege.rechts;
  return verbinder(stueck, /** @type {string} */ (weiter));
}

/** @param {string} stueck @returns {"+"|"-"} */
const richtungVon = (stueck) => (stueck.endsWith("+") ? "+" : "-");

/** Bremsweg aus dem Tempo `v`. @param {number} v @param {number} [bremsen] */
export const bremsweg = (v, bremsen = BREMSEN) => (v * v) / (2 * bremsen);

/**
 * Der nächste Halt, den der Zug auf Stopp noch erreicht: Ort, Fahrtrichtung und Weg dorthin. Ein Halt, der näher liegt
 * als der Bremsweg, bleibt unbeachtet; der Zug fährt dann bis zum nächsten Ort. Voll heißt: kein Halt.
 * @param {Spiel} z
 */
export function halteVoraus(z) {
  if (z.zug.fahrt === "voll") return null;
  if (z.zug.ort) return { ort: z.zug.ort, richtung: richtungVon(z.zug.spur[z.zug.spur.length - 1]), weg: 0 };
  let stueck = z.zug.spur[z.zug.spur.length - 1];
  let w = z.zug.w;
  let weg = 0;
  let pfeil = /** @type {Weg|null} */ (z.zug.pfeil);
  // Bis zu 40 % härter bremsen als üblich geht noch (siehe `neuesTempo`); was später kommt, wird ausgelassen.
  const noetig = Math.max(0, bremsweg(z.zug.v) * 0.7 - 1);
  for (let i = 0; i < 40; i++) {
    const halt = haltVoraus(z, stueck, w);
    if (halt && weg + halt.bei - w >= noetig)
      return { ort: halt.ort, richtung: richtungVon(stueck), weg: weg + halt.bei - w };
    weg += laenge(stueck) - w;
    const naechstes = folge(stueck, pfeil);
    if (!stueck.includes(">")) pfeil = null;
    stueck = naechstes;
    w = 0;
  }
  return null;
}

/** Ort und Fahrtrichtung, wo der Zug halten wird oder steht; `null` bei voller Fahrt. @param {Spiel} z */
export function naechsterHalt(z) {
  const halt = halteVoraus(z);
  return halt && { ort: halt.ort, richtung: halt.richtung };
}

/**
 * Neues Tempo nach `dt`: Es steigt bis `vmax`, fällt aber so, dass der Zug auf `weg` genau zum Stehen kommt.
 * @param {number} v @param {number} vmax @param {number} weg Weg bis zum Halt, `Infinity` ohne Halt
 * @param {number} dt @param {number} anfahren @param {number} bremsen
 */
export function neuesTempo(v, vmax, weg, dt, anfahren = ANFAHREN, bremsen = BREMSEN) {
  // Wäre der Halt mit dem üblichen Bremsen nicht mehr zu schaffen, bremst der Zug so hart, wie es braucht.
  const noetig = weg > 0 ? (v * v) / (2 * weg) : 0;
  if (noetig > bremsen) return Math.max(SCHLEICHEN, v - noetig * dt);
  const grenze = Math.max(SCHLEICHEN, Math.sqrt(2 * bremsen * Math.max(0, weg)));
  const ziel = Math.min(vmax, grenze);
  return v < ziel ? Math.min(ziel, v + anfahren * dt) : Math.max(ziel, v - bremsen * dt);
}

/** Vergisst Stücke, die auch hinter dem längsten Zug liegen. @param {Spiel} z */
function kuerze(z) {
  const { spur } = z.zug;
  let gemerkt = z.zug.w + spur.slice(0, -1).reduce((summe, s) => summe + laenge(s), 0);
  while (spur.length > 1 && gemerkt - laenge(spur[0]) >= SPURLAENGE) {
    gemerkt -= laenge(/** @type {string} */ (spur.shift()));
  }
}

/** @param {Spiel} z @param {number} dt */
export function fahreWeiter(z, dt) {
  const { zug } = z;
  stelleEin(z);
  if (zug.ort) {
    if (zug.fahrt === "stopp") return;
    for (const id of zug.wagen) gibZurueck(z, z.wagen[id]);
    zug.ort = null;
  }
  const ziel = halteVoraus(z);
  zug.v = neuesTempo(zug.v, FAHRTEMPO * (1 + 0.25 * z.tempo), ziel ? ziel.weg : Number.POSITIVE_INFINITY, dt);
  let schritt = zug.v * dt;
  for (;;) {
    const stueck = zug.spur[zug.spur.length - 1];
    const halt = ziel ? haltVoraus(z, stueck, zug.w) : null;
    if (halt && halt.ort === ziel?.ort && zug.w + schritt >= halt.bei) {
      zug.w = halt.bei;
      zug.ort = halt.ort;
      zug.v = 0;
      break;
    }
    const rest = laenge(stueck) - zug.w;
    if (schritt <= rest) {
      zug.w += schritt;
      break;
    }
    schritt -= rest;
    zug.spur.push(folge(stueck, zug.pfeil));
    zug.w = 0;
    // Der Pfeil galt für diesen Knoten.
    if (!stueck.includes(">")) zug.pfeil = null;
    stelleEin(z);
  }
  kuerze(z);
}
