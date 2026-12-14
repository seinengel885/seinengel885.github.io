/* Untere Leiste: der Zug und die Stumpfgleise des Ortes als Wagenreihen.
   Die Kupplung vor einem Wagen trennt bzw. holt alles von diesem Wagen bis zum Ende der Reihe. */
import { h } from "../shared/js/dom.js";
import { toast } from "../shared/js/toast.js";
import { WARENFARBE } from "./farben.js";
import { abkoppeln, ankoppeln } from "./logik.js";
import { ORTE, plaetze, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

const SCHERE = "✂";
const KUPPELN = "⛓";

/** @param {string} id */
const ortName = (id) => ORTE.find((o) => o.id === id)?.name ?? id;
/** @param {string} id */
const ortKurz = (id) => ORTE.find((o) => o.id === id)?.kurz ?? id;

/** Gewähltes Gleis zum Abstellen (nur bei Orten mit zweien). */
let wahl = 0;

/** @param {Spiel} z @param {number} id */
function kachel(z, id) {
  const w = z.wagen[id];
  const farbe = WARENFARBE[w.typ];
  const ziel = w.arbeit ? "…" : w.ladung ? ortKurz(w.ladung.nach) : "leer";
  const el = h(
    "span",
    { class: w.ladung ? "eb-wagen" : "eb-wagen eb-wagen--leer", title: `${WAREN[w.typ].name}: ${ziel}` },
    h("b", {}, WAREN[w.typ].kurz),
    h("small", {}, ziel),
  );
  el.style.setProperty("--eb-farbe", w.ladung ? farbe.voll : farbe.leer);
  el.style.setProperty("--eb-rand", farbe.voll);
  el.style.setProperty("--eb-schrift", w.ladung ? farbe.schrift : "#222");
  return el;
}

/** @param {string} zeichen @param {string} name @param {boolean} geht @param {string} grund @param {() => void} tun */
function kupplung(zeichen, name, geht, grund, tun) {
  const knopf = h(
    "button",
    { type: "button", class: geht ? "eb-kupplung" : "eb-kupplung eb-kupplung--nein", "aria-label": name },
    zeichen,
  );
  knopf.addEventListener("click", () => (geht ? tun() : toast(grund)));
  return knopf;
}

/** @param {Spiel} z @param {() => void} fertig */
function zugReihe(z, fertig) {
  const { zug } = z;
  const ort = zug.manoever ? null : zug.ort;
  const liegen = ort ? z.gleise[`${ort}:${wahl}`].length : 0;
  return h(
    "div",
    { class: "eb-reihe", "data-reihe": "zug" },
    h("span", { class: "eb-lok" }, "Lok"),
    ...zug.wagen.flatMap((id, i) => {
      const passt = !!ort && liegen + zug.wagen.length - i <= plaetze(z, ort);
      const knopf = ort
        ? kupplung(SCHERE, "Ab hier abkuppeln", passt, "Auf dem Gleis ist nicht genug Platz.", () => {
            abkoppeln(z, i, wahl);
            fertig();
          })
        : h("span", { class: "eb-fuge" });
      return [knopf, kachel(z, id)];
    }),
  );
}

/** @param {Spiel} z @param {string} ort @param {number} g @param {number} anzahl Gleise am Ort @param {() => void} fertig */
function gleisReihe(z, ort, g, anzahl, fertig) {
  const ids = z.gleise[`${ort}:${g}`];
  const marke = h(
    anzahl > 1 ? "button" : "span",
    { class: anzahl > 1 && g === wahl ? "eb-marke eb-marke--an" : "eb-marke", type: anzahl > 1 ? "button" : null },
    anzahl > 1 ? `G${g + 1}` : "Gleis",
  );
  if (anzahl > 1) {
    marke.setAttribute("aria-pressed", String(g === wahl));
    marke.addEventListener("click", () => {
      wahl = g;
      fertig();
    });
  }
  const frei = Math.max(0, plaetze(z, ort) - ids.length);
  return h(
    "div",
    { class: "eb-reihe eb-reihe--gleis", "data-reihe": `gleis${g}` },
    marke,
    ...ids.flatMap((id, i) => {
      // Während des Rangierens nimmt die Lok nichts an.
      if (z.zug.manoever) return [h("span", { class: "eb-fuge" }), kachel(z, id)];
      const passt = z.zug.wagen.length + ids.length - i <= z.kraft;
      const knopf = kupplung(KUPPELN, "Ab hier ankuppeln", passt, `Die Lok zieht nur ${z.kraft} Wagen.`, () => {
        ankoppeln(z, g, ids.length - i);
        fertig();
      });
      return [knopf, kachel(z, id)];
    }),
    ...Array.from({ length: frei }, () => h("span", { class: "eb-frei" })),
  );
}

/** Was sich in der Leiste ändern kann; nur dann wird neu gebaut (sonst gingen Tipps verloren). @param {Spiel} z */
function stand(z) {
  const { zug } = z;
  const reihen = [
    zug.wagen,
    ...ORTE.filter((o) => o.id === zug.ort).flatMap((o) => [0, 1].map((g) => z.gleise[`${o.id}:${g}`] ?? [])),
  ];
  const wagen = reihen.map((ids) =>
    ids.map((id) => `${id}${z.wagen[id].ladung?.nach ?? "-"}${z.wagen[id].arbeit ? "*" : ""}`).join(),
  );
  return JSON.stringify([zug.ort, zug.ziel, !!zug.manoever, z.kraft, z.stufe, wahl, wagen]);
}

/** @param {HTMLElement} ziel @param {Spiel} z */
export function zeigeLeiste(ziel, z) {
  const jetzt = stand(z);
  if (ziel.dataset.stand === jetzt) return;
  ziel.dataset.stand = jetzt;
  const { zug } = z;
  const ort = ORTE.find((o) => o.id === zug.ort);
  if (!ort || wahl >= ort.gleise) wahl = 0;
  const neu = () => zeigeLeiste(ziel, z);
  const titel = zug.ziel ? `→ ${ortName(zug.ziel)}` : ort ? ort.name : "";
  ziel.replaceChildren(
    h("h2", { class: "eb-titel" }, titel),
    zugReihe(z, neu),
    ...(ort ? Array.from({ length: ort.gleise }, (_, g) => gleisReihe(z, ort.id, g, ort.gleise, neu)) : []),
  );
}
