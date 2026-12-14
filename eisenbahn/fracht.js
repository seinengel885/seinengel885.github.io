/* Nachfrage, Be- und Entladen, Bezahlung. */
import { EILZEIT, MAX_WARTEN, ORTE, ortNummer, STRECKEN, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./welt.js").Wagen} Wagen */

/** Ausbaustufe eines Ortes (1–4), wächst mit den Lieferungen. @param {Spiel} z @param {string} ort */
export const groesse = (z, ort) => Math.min(4, 1 + Math.floor((z.geliefert[ort] ?? 0) / 8));

/** Lohn für eine Wagenladung. @param {Spiel} z @param {import("./welt.js").Ladung} l */
export function lohn(z, l) {
  const schritte = Math.abs(ortNummer(l.nach) - ortNummer(l.von));
  const weg = Math.min(schritte, ORTE.length - schritte);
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

/** Bricht laufendes Laden ab; angefangene Fracht wartet wieder. @param {Spiel} z @param {Wagen} w */
export function brichAb(z, w) {
  if (w.arbeit?.fracht) z.warten.unshift(w.arbeit.fracht);
  w.arbeit = null;
}

/**
 * Lässt einen Wagen, der am Ort steht, weiter be- oder entladen.
 * @param {Spiel} z @param {Wagen} w @param {string} ort @param {number} dt
 */
export function arbeite(z, w, ort, dt) {
  if (!w.arbeit) {
    if (w.ladung) {
      if (w.ladung.nach !== ort) return;
      w.arbeit = { fracht: null, rest: WAREN[w.typ].dauer };
    } else {
      const i = z.warten.findIndex((f) => f.von === ort && f.ware === w.typ);
      if (i < 0) return;
      w.arbeit = { fracht: z.warten.splice(i, 1)[0], rest: WAREN[w.typ].dauer };
    }
  }
  w.arbeit.rest -= dt;
  if (w.arbeit.rest > 0) return;
  if (w.arbeit.fracht) {
    w.ladung = { ...w.arbeit.fracht, seit: z.zeit };
  } else if (w.ladung) {
    z.geld += lohn(z, w.ladung);
    z.geliefert[ort] = (z.geliefert[ort] ?? 0) + 1;
    w.ladung = null;
  }
  w.arbeit = null;
}
