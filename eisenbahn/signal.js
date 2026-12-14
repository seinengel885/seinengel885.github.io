/* Formsignale an beiden Bahnsteigenden, eines je Richtung: Arm waagrecht heißt Halt, Arm schräg nach oben Fahrt. */

import { naechsterHalt } from "./fahren.js";
import { LAND } from "./farben.js";
import { punktAuf } from "./geometrie.js";
import { haltAm, ORTE, offen } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

/**
 * Halt zeigt das Signal der Richtung, aus der der Zug dort halten wird oder steht.
 * @param {Spiel} z @param {string} ort @param {"+"|"-"} richtung
 */
export function stellung(z, ort, richtung) {
  const halt = naechsterHalt(z);
  return halt?.ort === ort && halt.richtung === richtung ? "halt" : "fahrt";
}

/** @param {CanvasRenderingContext2D} c @param {number} x Fuß des Masts @param {number} y @param {boolean} halt */
function signal(c, x, y, halt) {
  c.fillStyle = LAND.lokDach;
  c.fillRect(x - 3, y - 1, 6, 2);
  c.fillRect(x - 1, y - 16, 2, 16);
  c.save();
  c.translate(x, y - 14);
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
 * Fuß des Signals: vorn an der Lok, die in Richtung `richtung` hält.
 * @param {import("./welt.js").Ort} ort @param {"+"|"-"} richtung
 */
export function standort(ort, richtung) {
  const erstes = ort.gleise[0];
  const p = punktAuf(`${ort.kante}${richtung}`, haltAm(ort, richtung) - 6);
  // Neben dem Gleis gegenüber dem Stumpfgleis. Bei einem Gleis bleiben beide Signale auf dieser Seite; am
  // Rangierbahnhof wechselt die Seite mit der Richtung, weil je Seite ein Stumpfgleis liegt.
  let seite = (ort.kante.length > 1 && erstes === "-") || ort.gleise.length > 1 ? -13 : 13;
  if (richtung !== erstes && ort.gleise.length === 1) seite = -seite;
  const weit = ort.gleise.length > 1 ? 1.3 : 1;
  return { x: p.x + p.dy * seite * weit, y: p.y - p.dx * seite * weit + 6 };
}

/** @param {CanvasRenderingContext2D} c @param {Spiel} z */
export function zeichneSignale(c, z) {
  for (const ort of ORTE) {
    if (!offen(z, ort.id)) continue;
    for (const richtung of /** @type {const} */ (["+", "-"])) {
      const { x, y } = standort(ort, richtung);
      signal(c, x, y, stellung(z, ort.id, richtung) === "halt");
    }
  }
}
