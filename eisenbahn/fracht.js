/* Nachfrage, Be- und Entladen, Bezahlung. */
import { EILZEIT, MAX_WARTEN, ORTE, ortNummer, STRECKEN, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./welt.js").Wagen} Wagen */

/** Ausbaustufe eines Ortes (1–4), wächst mit den Lieferungen. @param {Spiel} z @param {string} ort */
export const groesse = (z, ort) => Math.min(4, 1 + Math.floor((z.geliefert[ort] ?? 0) / 8));

/** Lohn für eine Wagenladung. @param {Spiel} z @param {import("./welt.js").Ladung} l */
export function lohn(z, l) {
  // Gefahren wird nur vorwärts, also zählt der Weg in Fahrtrichtung.
  const weg = (ortNummer(l.nach) - ortNummer(l.von) + ORTE.length) % ORTE.length;
  const eile = z.zeit - l.seit <= EILZEIT ? 1.5 : 1;
  return Math.round((WAREN[l.ware].lohn * (1 + 0.25 * (weg - 1)) * eile) / 5) * 5;
}

/** @param {Spiel} z @param {number} dt */
export function neueNachfrage(z, dt) {
  if (z.flaute) return;
  STRECKEN.forEach((strecke, i) => {
    if (strecke.ware === "C" && !z.zeche) return;
    z.takt[i] -= dt;
    if (z.takt[i] > 0) return;
    z.takt[i] += strecke.takt * (1.1 - 0.1 * groesse(z, strecke.von));
    const { von, nach, ware } = strecke;
    const liegen = z.warten.filter((f) => f.von === von && f.nach === nach && f.ware === ware);
    if (liegen.length < MAX_WARTEN) z.warten.push({ von, nach, ware });
  });
}

/** Toleranz gegen Rundungsreste beim Zählen in Zeitschritten. */
const GENAU = 1e-9;

/** @param {number} geld */
const aufFuenf = (geld) => Math.round(geld / 5) * 5;

/**
 * Zahlt beim Entladen laufend mit, damit auch ein halb entladener Wagen seinen Teil bringt.
 * @param {Spiel} z @param {Wagen} w @param {import("./welt.js").Ladung} l @param {number} schritt
 */
function entlade(z, w, l, schritt) {
  l.menge ??= l.anteil;
  l.wert ??= lohn(z, l);
  const rest = l.anteil - schritt <= GENAU ? 0 : l.anteil - schritt;
  z.geld += aufFuenf(l.wert * l.anteil) - aufFuenf(l.wert * rest);
  l.anteil = rest;
  if (rest > 0) return;
  z.geliefert[l.nach] = (z.geliefert[l.nach] ?? 0) + l.menge;
  w.ladung = null;
}

/** Unter diesem Stand lohnt die Fracht nicht: Sie bliebe sonst am Wagen hängen und brächte nichts. */
const MINDESTSTAND = 0.1;

/**
 * Bei der Abfahrt: Kaum begonnene Fracht wartet wieder, der Wagen ist leer.
 * @param {Spiel} z @param {Wagen} w
 */
export function gibZurueck(z, w) {
  const l = w.ladung;
  if (!l || l.menge !== undefined || l.anteil >= MINDESTSTAND) return;
  z.warten.unshift({ von: l.von, nach: l.nach, ware: l.ware });
  w.ladung = null;
}

/**
 * Lässt einen Wagen, der am Ort steht, weiter be- oder entladen. Fährt er weg, bleibt sein Stand erhalten;
 * nachgeladen wird nur am Herkunftsort.
 * @param {Spiel} z @param {Wagen} w @param {string} ort @param {number} dt
 */
export function arbeite(z, w, ort, dt) {
  if (!w.ladung) {
    const i = z.warten.findIndex((f) => f.von === ort && f.ware === w.typ);
    if (i < 0) return;
    w.ladung = { ...z.warten.splice(i, 1)[0], seit: z.zeit, anteil: 0 };
  }
  const l = w.ladung;
  const schritt = dt / WAREN[w.typ].dauer;
  if (l.nach === ort) entlade(z, w, l, schritt);
  else if (l.von === ort && l.menge === undefined && l.anteil < 1) {
    l.anteil = l.anteil + schritt >= 1 - GENAU ? 1 : l.anteil + schritt;
  }
}
