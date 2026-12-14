/* Formsignal hinter jedem Halt: Arm waagrecht heißt Halt, Arm schräg nach oben Fahrt. */
import { LAND } from "./farben.js";
import { innen } from "./geometrie.js";
import { offen } from "./logik.js";
import { HALT, ORTE, weiche } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

/** Halt zeigt das Signal, an dem der Zug halten soll oder steht. @param {Spiel} z @param {string} ort */
export const stellung = (z, ort) => ((z.zug.ziel ?? z.zug.ort) === ort ? "halt" : "fahrt");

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
    // Außen neben dem Gleis, kurz vor der haltenden Lok.
    const p = innen(weiche(ort.id) + HALT + 15, -14);
    // Oben im Feld nicht über den Rand hinaus.
    signal(c, p.x, Math.max(27, p.y + 6), stellung(z, ort.id) === "halt");
  }
}
