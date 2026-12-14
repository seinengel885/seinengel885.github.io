/* Formsignal hinter jedem Halt: Arm waagrecht heißt Halt, Arm schräg nach oben Fahrt. */

import { naechsterHalt } from "./fahren.js";
import { LAND } from "./farben.js";
import { punktAuf } from "./geometrie.js";
import { HALT, ORTE, offen, SW } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

/** Halt zeigt das Signal, an dem der Zug halten wird oder steht. @param {Spiel} z @param {string} ort */
export const stellung = (z, ort) => (naechsterHalt(z) === ort ? "halt" : "fahrt");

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

/** @param {CanvasRenderingContext2D} c @param {Spiel} z */
export function zeichneSignale(c, z) {
  for (const ort of ORTE) {
    if (!offen(z, ort.id)) continue;
    // Neben dem Gleis gegenüber dem Stumpfgleis, kurz vor der haltenden Lok.
    const richtung = ort.gleise[0];
    const p = punktAuf(`${ort.kante}${richtung}`, SW + HALT - 6);
    // Am Rangierbahnhof liegt dort das zweite Gleis, darum auf die andere Seite.
    const seite = (ort.kante.length > 1 && richtung === "-") || ort.gleise.length > 1 ? -13 : 13;
    const weit = ort.gleise.length > 1 ? 1.3 : 1;
    signal(c, p.x + p.dy * seite * weit, p.y - p.dx * seite * weit + 6, stellung(z, ort.id) === "halt");
  }
}
