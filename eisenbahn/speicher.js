/* Spielstand im Browser des Geräts. */
import { stelleEin } from "./fahren.js";
import { neuesSpiel, startzug } from "./logik.js";
import { STRECKEN, WAREN } from "./welt.js";

const SCHLUESSEL = "kleinbahn-v1";

/** Ohne nutzbaren Speicher (gesperrt, privates Fenster) läuft das Spiel ohne Merken. @returns {import("./welt.js").Spiel} */
export function ladeSpiel() {
  try {
    const text = localStorage.getItem(SCHLUESSEL);
    if (text) return uebernehme(JSON.parse(text));
  } catch (fehler) {
    console.warn("Spielstand nicht lesbar:", fehler);
  }
  return neuesSpiel();
}

/**
 * Bringt einen Stand früherer Fassungen (Wagen mit `arbeit`, weniger Strecken, Ringgleis) auf die heutige Form.
 * @param {any} z @returns {import("./welt.js").Spiel}
 */
export function uebernehme(z) {
  while (z.takt.length < STRECKEN.length) z.takt.push(STRECKEN[z.takt.length].takt);
  for (const w of Object.values(z.wagen)) {
    const a = /** @type {any} */ (w).arbeit;
    const ladung = /** @type {any} */ (w).ladung;
    if (ladung) ladung.anteil ??= 1;
    else if (a?.fracht) {
      const dauer = WAREN[/** @type {import("./welt.js").Ware} */ (a.fracht.ware)].dauer;
      /** @type {any} */ (w).ladung = { ...a.fracht, seit: z.zeit, anteil: 1 - a.rest / dauer };
    }
    delete (/** @type {any} */ (w).arbeit);
  }
  // Ringgleis: Positionen gibt es nicht mehr. Die Wagen bleiben in Zug und Gleisen, der Zug startet neu.
  if (!z.zug.spur) {
    z.zug = startzug(z.zug.wagen);
    stelleEin(z);
  }
  return z;
}

/** @param {import("./welt.js").Spiel} z */
export function speichere(z) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(z));
  } catch {
    // Speicher gesperrt oder voll: weiterspielen ohne Merken.
  }
}
