/* Stellpult unten rechts im Spielfeld: Richtungspfeile und Fahrhebel. */
import { moeglich, schalte, setzePfeil } from "./fahren.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

const PFEILE = /** @type {const} */ (["links", "rechts"]);

/** @param {string} id */
const el = (id) => /** @type {HTMLButtonElement} */ (document.getElementById(id));

/** @param {() => Spiel} spiel das laufende Spiel (wechselt bei „Neu beginnen“) */
export function verbinde(spiel) {
  for (const pfeil of PFEILE) el(`eb-${pfeil}`).addEventListener("click", () => setzePfeil(spiel(), pfeil));
  el("eb-hebel").addEventListener("click", () => schalte(spiel(), spiel().zug.fahrt === "voll" ? "stopp" : "voll"));
}

/** Führt Anzeige nach, ohne unverändertes anzufassen. @param {Element} knopf @param {string} name @param {string} wert */
function setze(knopf, name, wert) {
  if (knopf.getAttribute(name) !== wert) knopf.setAttribute(name, wert);
}

/** @param {Spiel} z */
export function zeigeSteuer(z) {
  const wege = moeglich(z);
  for (const pfeil of PFEILE) {
    const knopf = el(`eb-${pfeil}`);
    if (knopf.disabled === !!wege[pfeil]) knopf.disabled = !wege[pfeil];
    setze(knopf, "aria-pressed", String(z.zug.pfeil === pfeil));
  }
  const hebel = el("eb-hebel");
  setze(hebel, "aria-checked", String(z.zug.fahrt === "voll"));
  const griff = /** @type {HTMLElement} */ (hebel.firstElementChild);
  const text = z.zug.fahrt === "voll" ? "Voll" : "Stopp";
  if (griff.textContent !== text) griff.textContent = text;
}
