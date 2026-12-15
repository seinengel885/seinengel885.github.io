/* Formsignale an den Bahnsteigenden, eines je Richtung, gleich vor der haltenden Lok: Arm waagrecht heißt Halt, Arm schräg nach oben Fahrt. */

import { naechsterHalt } from "./fahren.js";
import { LAND } from "./farben.js";
import { punktAuf, stumpf } from "./geometrie.js";
import { auf, KANTENNAMEN, kante } from "./netz.js";
import { gleiseAm, haltAm, ORTE, offen } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

/**
 * Halt zeigt das Signal der Richtung, aus der der Zug dort halten wird oder steht.
 * @param {Spiel} z @param {string} ort @param {"+"|"-"} richtung
 */
export function stellung(z, ort, richtung) {
  const halt = naechsterHalt(z);
  return halt?.ort === ort && halt.richtung === richtung ? "halt" : "fahrt";
}

/**
 * @param {CanvasRenderingContext2D} c @param {number} x Fuß des Masts @param {number} y @param {boolean} halt
 * @param {number} arm 1 zeigt nach rechts, -1 nach links: immer vom Gleis weg
 */
function signal(c, x, y, halt, arm) {
  c.fillStyle = LAND.lokDach;
  c.fillRect(x - 3, y - 1, 6, 2);
  c.fillRect(x - 1, y - 16, 2, 16);
  c.save();
  c.translate(x, y - 14);
  c.scale(arm, 1);
  c.rotate(halt ? 0 : -Math.PI / 4);
  c.fillStyle = LAND.signalArm;
  c.fillRect(0, -2, 11, 4);
  c.beginPath();
  c.arc(11, 0, 3, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.fillStyle = halt ? LAND.halt : LAND.fahrt;
  c.beginPath();
  c.arc(x, y - 9, 2.6, 0, Math.PI * 2);
  c.fill();
}

/**
 * Punkte der anderen Strecken und aller gebauten Abstellgleise.
 * @param {string} eigene Kante des Signals @param {Spiel} z
 */
const belegt = (eigene, z) => [
  ...KANTENNAMEN.filter((name) => name !== eigene).flatMap((name) => verlauf(kante(`${name}+`))),
  ...ORTE.flatMap((o) => gleiseAm(z, o.id).flatMap((g) => verlauf(stumpf(o.id, g.richtung, g.nr), 112))),
];

/** @param {import("./netz.js").Linie} l @param {number} [bis] */
const verlauf = (l, bis = Number.POSITIVE_INFINITY) => {
  const ende = Math.min(bis, l.l[l.l.length - 1]);
  return Array.from({ length: Math.floor(ende / 4) + 1 }, (_, i) => auf(l, i * 4));
};

/** Versatz längs zum Haltepunkt und quer zum Gleis, den ein Signal nehmen darf: nie hinter der Lok. */
const WEGE = [14, 20, 26, 32, 38, 44, 50, 56, 64, 72, 82, 92];
const QUER = [13, 11, 17, 21, 25, 30, 35];
/** Hier steht das Signal am liebsten: gleich hinter dem Ende des Bahnsteigs. */
const WUNSCH = 14;

/** @type {Map<string, { x: number, y: number, arm: number }>} */
const orte = new Map();

/**
 * Fuß des Signals: in Fahrtrichtung rechts vom Gleis, vorn an der Lok, die in Richtung `richtung` hält. Liegt dort
 * ein Abstellgleis, rückt es ein Stück weiter.
 * @param {import("./welt.js").Ort} ort @param {"+"|"-"} richtung @param {Spiel} z
 */
export function standort(ort, richtung, z) {
  const name = `${ort.id}${richtung} ${JSON.stringify(z.gebaut ?? {})}`;
  let s = orte.get(name);
  if (s) return s;
  const gleise = belegt(ort.kante, z);
  const bei = (/** @type {number} */ weg, /** @type {number} */ quer) => {
    const p = punktAuf(`${ort.kante}${richtung}`, haltAm(ort, richtung) + weg);
    const x = p.x - p.dy * quer;
    return { x, y: p.y + p.dx * quer + 6, arm: x < p.x ? -1 : 1 };
  };
  // Zuerst die Stellen nah am Wunschplatz; längs zählt weniger als quer weg vom Gleis.
  const frei = WEGE.flatMap((weg) => QUER.map((quer) => ({ weg, quer })))
    .sort(
      (a, b) =>
        Math.abs(a.weg - WUNSCH) + 2 * Math.abs(a.quer - 13) - Math.abs(b.weg - WUNSCH) - 2 * Math.abs(b.quer - 13),
    )
    .map(({ weg, quer }) => bei(weg, quer))
    .find((o) => gleise.every((g) => [2, 8, 14].every((h) => Math.hypot(g.x - o.x, g.y - (o.y - h)) > 8)));
  s = frei ?? bei(WUNSCH, 13);
  orte.set(name, s);
  return s;
}

/** @param {CanvasRenderingContext2D} c @param {Spiel} z */
export function zeichneSignale(c, z) {
  for (const ort of ORTE) {
    if (!offen(z, ort.id)) continue;
    for (const richtung of /** @type {const} */ (["+", "-"])) {
      const { x, y, arm } = standort(ort, richtung, z);
      signal(c, x, y, stellung(z, ort.id, richtung) === "halt", arm);
    }
  }
}
