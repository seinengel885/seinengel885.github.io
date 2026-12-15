/* Untere Leiste: der Zug und die Stumpfgleise des Ortes, die hinter ihm abzweigen (die anderen erreicht er nicht).
   Die Marke links schaltet durch diese Gleise, am Ende steht „Neues Gleis bauen“. */
import { h } from "../shared/js/dom.js";
import { gleisAngebot, platzAngebot } from "./kauf.js";
import { erreichbare } from "./logik.js";
import { bauReihe, gleisReihe, zeigeStand, zugReihe } from "./reihen.js";
import { gleiseAm, ORTE } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

/** Angezeigte Stelle in der Liste der erreichbaren Gleise; eine Stelle hinter dem letzten ist „neues Gleis bauen“. */
let wahl = 0;
/** Halt, für den `wahl` zuletzt von selbst gesetzt wurde. */
let gewaehltFuer = "";
/** Spiel, zu dem die Wahl gehört („Neu beginnen“ tauscht es aus). @type {Spiel|null} */
let gewaehltIn = null;

/** Fahrtrichtung des Zuges. @param {Spiel} z @returns {"+"|"-"} */
const richtungDes = (z) => (z.zug.spur.at(-1)?.endsWith("-") ? "-" : "+");

/** Kann der Zug hier ein Gleis bauen lassen? @param {Spiel} z */
const baubar = (z) => !!z.zug.ort && !!gleisAngebot(z, z.zug.ort, richtungDes(z));

/** Ort und Richtung, für die gerade ein neues Gleis zur Wahl steht (für die Vorschau im Feld). @param {Spiel} z */
export function bauOrt(z) {
  const { ort } = z.zug;
  if (!ort || !gewaehltFuer.startsWith(`${ort} `) || wahl < erreichbare(z).length || !baubar(z)) return null;
  return { ort, richtung: richtungDes(z) };
}

/** Was sich in der Leiste ändern kann; nur dann wird neu gebaut (sonst gingen Tipps verloren). @param {Spiel} z */
function stand(z) {
  const { zug } = z;
  const ort = zug.ort;
  const gleise = ort ? gleiseAm(z, ort).map((_, g) => z.gleise[`${ort}:${g}`]) : [];
  const wagen = [zug.wagen, ...gleise].map((ids) => ids.map((id) => `${id}${z.wagen[id].ladung?.nach ?? "-"}`).join());
  const g = erreichbare(z)[wahl];
  const angebot = ort && g !== undefined ? platzAngebot(z, ort, g) : null;
  const bau = ort && baubar(z) ? gleisAngebot(z, ort, richtungDes(z))?.moeglich : null;
  return JSON.stringify([
    ort,
    ort && zug.spur.at(-1),
    !!zug.manoever,
    z.kraft,
    z.mehr,
    z.gebaut,
    angebot?.moeglich,
    bau,
    wahl,
    wagen,
  ]);
}

/** @param {HTMLElement} ziel @param {Spiel} z */
export function zeigeLeiste(ziel, z) {
  // Bei der Ankunft steht das erste erreichbare Gleis zur Wahl.
  const halt = z.zug.ort ? `${z.zug.ort} ${z.zug.spur.at(-1)}` : "";
  if (halt !== gewaehltFuer || z !== gewaehltIn) {
    gewaehltFuer = halt;
    gewaehltIn = z;
    wahl = 0;
  }
  const jetzt = stand(z);
  if (ziel.dataset.stand === jetzt) {
    // Nur Schrift und Balken nachführen: Ein Neubau würde einen Tipp mitten im Druck schlucken.
    for (const el of /** @type {NodeListOf<HTMLElement>} */ (ziel.querySelectorAll("[data-wagen]"))) {
      zeigeStand(el, z.wagen[Number(el.dataset.wagen)]);
    }
    return;
  }
  ziel.dataset.stand = jetzt;
  const { zug } = z;
  const ort = ORTE.find((o) => o.id === zug.ort);
  const liste = erreichbare(z);
  const stellen = liste.length + (baubar(z) ? 1 : 0);
  if (!ort || wahl >= stellen) wahl = 0;
  const neu = () => zeigeLeiste(ziel, z);
  const schalte = () => {
    wahl = (wahl + 1) % Math.max(1, stellen);
    neu();
  };
  const g = ort ? liste[wahl] : undefined;
  const zeile =
    ort && g !== undefined
      ? gleisReihe(z, ort.id, g, schalte, neu, neu)
      : ort && baubar(z)
        ? bauReihe(z, ort.id, richtungDes(z), schalte, () => {
            wahl = erreichbare(z).length - 1;
            neu();
          })
        : null;
  ziel.replaceChildren(
    h("h2", { class: "eb-titel" }, ort ? ort.name : "Unterwegs"),
    zugReihe(z, g ?? null, neu),
    ...(zeile ? [zeile] : []),
  );
}
