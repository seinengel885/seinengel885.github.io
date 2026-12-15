/* Nachfrage, Be- und Entladen, Bezahlung. */
import { EILZEIT, entfernung, STRECKEN, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./welt.js").Wagen} Wagen */

/** Größe eines Ortes (1–4): Jede Ausbaustufe, die der Spieler bezahlt, bringt mehr Nachfrage. @param {Spiel} z @param {string} ort */
export const groesse = (z, ort) => 1 + (z.ausbau?.[ort] ?? 0);

/** Wie viele Ladungen auf einer Strecke höchstens warten: Größere Orte lagern mehr. @param {Spiel} z @param {import("./welt.js").Fracht & { max: number, klein?: boolean }} s */
export const lager = (z, s) => s.max + (s.klein ? 0 : groesse(z, s.von) - 1);

/** Lohn für eine Wagenladung. @param {Spiel} z @param {import("./welt.js").Ladung} l */
export function lohn(z, l) {
  const weg = entfernung(l.von, l.nach);
  const eile = z.zeit - l.seit <= EILZEIT ? 1.5 : 1;
  return Math.round((WAREN[l.ware].lohn * (1 + 0.25 * (weg - 1)) * eile) / 5) * 5;
}

/** @param {Spiel} z @param {number} dt */
export function neueNachfrage(z, dt) {
  if (z.flaute) return;
  STRECKEN.forEach((strecke, i) => {
    if (!z.zeche && (strecke.von === "zeche" || strecke.nach === "zeche")) return;
    z.takt[i] -= dt;
    if (z.takt[i] > 0) return;
    // Je Ausbaustufe des Herkunftsorts ein gutes Drittel mehr Nachfrage.
    // Jede Strecke läuft für sich; der Abstand schwankt, damit die Ladungen nicht im Gleichtakt erscheinen.
    z.takt[i] += (strecke.takt / (1 + 0.35 * (groesse(z, strecke.von) - 1))) * (0.7 + 0.6 * Math.random());
    const { von, nach, ware } = strecke;
    const liegen = z.warten.filter((f) => f.von === von && f.nach === nach && f.ware === ware);
    if (liegen.length < lager(z, strecke)) z.warten.push({ von, nach, ware });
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
 * Wird der Wagen gerade be- oder entladen? Nur dann zeigt er einen Balken.
 * @param {Wagen} w @param {string} ort Ort, an dem er steht
 */
export function arbeitet(w, ort) {
  const l = w.ladung;
  if (!l || l.anteil >= 1) return false;
  return l.nach === ort || (l.von === ort && l.menge === undefined);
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
