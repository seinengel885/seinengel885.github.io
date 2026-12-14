/* Untere Leiste: der Zug und die Stumpfgleise des Ortes als Wagenreihen.
   Die Kupplung vor einem Wagen trennt bzw. holt alles von diesem Wagen bis zum Ende der Reihe. */
import { h } from "../shared/js/dom.js";
import { toast } from "../shared/js/toast.js";
import { WARENFARBE } from "./farben.js";
import { abkoppeln, ankoppeln, richtungPasst } from "./logik.js";
import { ORTE, plaetze, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

const SCHERE = "✂";
const KUPPELN = "⛓";
const FALSCH = "Dieses Gleis zweigt in die andere Richtung ab.";

/** @param {string} id */
const ortKurz = (id) => ORTE.find((o) => o.id === id)?.kurz ?? id;

/** Gewähltes Gleis zum Abstellen (nur bei Orten mit zweien). */
let wahl = 0;

/**
 * Ladestand eines angefangenen Wagens in Zehnerschritten, sonst `null`.
 * @param {import("./welt.js").Wagen} w
 */
function fuellstand(w) {
  if (!w.ladung || w.ladung.anteil >= 1) return null;
  return Math.min(90, Math.max(10, Math.round(w.ladung.anteil * 10) * 10));
}

/** @param {import("./welt.js").Wagen} w */
function zielText(w) {
  if (!w.ladung) return "leer";
  const teil = fuellstand(w);
  return teil === null ? ortKurz(w.ladung.nach) : `${ortKurz(w.ladung.nach)} ${teil}%`;
}

/** @param {Spiel} z @param {number} id */
function kachel(z, id) {
  const w = z.wagen[id];
  const farbe = WARENFARBE[w.typ];
  const ziel = zielText(w);
  const el = h(
    "span",
    {
      class: w.ladung ? "eb-wagen" : "eb-wagen eb-wagen--leer",
      title: `${WAREN[w.typ].name}: ${ziel}`,
      "data-wagen": id,
    },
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
  const falsch = !!ort && !richtungPasst(z, wahl);
  return h(
    "div",
    { class: "eb-reihe", "data-reihe": "zug" },
    h("span", { class: "eb-lok" }, "Lok"),
    ...zug.wagen.flatMap((id, i) => {
      const passt = !!ort && !falsch && liegen + zug.wagen.length - i <= plaetze(z, ort);
      const knopf = ort
        ? kupplung(SCHERE, "Ab hier abkuppeln", passt, falsch ? FALSCH : "Auf dem Gleis ist nicht genug Platz.", () => {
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
    // Gewählt ist immer das Gleis, das zur Fahrtrichtung passt.
    marke.addEventListener("click", () => {
      if (!richtungPasst(z, g)) toast(FALSCH);
    });
  }
  const frei = Math.max(0, plaetze(z, ort) - ids.length);
  const falsch = !z.zug.manoever && !richtungPasst(z, g);
  // Rechts ist der Prellbock: Die Reihe füllt sich von rechts, die Kupplung rechts vom Wagen holt ihn
  // samt allen links davon.
  const wagen = ids.map((id, i) => {
    // Während des Rangierens nimmt die Lok nichts an.
    if (z.zug.manoever) return [kachel(z, id), h("span", { class: "eb-fuge" })];
    const passt = !falsch && z.zug.wagen.length + ids.length - i <= z.kraft;
    const knopf = kupplung(
      KUPPELN,
      "Ab hier ankuppeln",
      passt,
      falsch ? FALSCH : `Die Lok zieht nur ${z.kraft} Wagen.`,
      () => {
        ankoppeln(z, g, ids.length - i);
        fertig();
      },
    );
    return [kachel(z, id), knopf];
  });
  return h(
    "div",
    {
      class: falsch ? "eb-reihe eb-reihe--gleis eb-reihe--falsch" : "eb-reihe eb-reihe--gleis",
      "data-reihe": `gleis${g}`,
    },
    marke,
    h("span", { class: "eb-rest" }),
    ...Array.from({ length: frei }, () => h("span", { class: "eb-frei" })),
    ...wagen.reverse().flat(),
  );
}

/** Was sich in der Leiste ändern kann; nur dann wird neu gebaut (sonst gingen Tipps verloren). @param {Spiel} z */
function stand(z) {
  const { zug } = z;
  const reihen = [
    zug.wagen,
    ...ORTE.filter((o) => o.id === zug.ort).flatMap((o) => [0, 1].map((g) => z.gleise[`${o.id}:${g}`] ?? [])),
  ];
  const wagen = reihen.map((ids) => ids.map((id) => `${id}${z.wagen[id].ladung?.nach ?? "-"}`).join());
  return JSON.stringify([zug.ort, zug.ort && zug.spur.at(-1), !!zug.manoever, z.kraft, z.stufe, wahl, wagen]);
}

/** @param {HTMLElement} ziel @param {Spiel} z */
export function zeigeLeiste(ziel, z) {
  // Am Ort ist das Gleis gewählt, das zur Fahrtrichtung passt.
  const passend = ORTE.find((o) => o.id === z.zug.ort)?.gleise.findIndex((_, g) => richtungPasst(z, g)) ?? -1;
  if (passend >= 0 && !z.zug.manoever) wahl = passend;
  const jetzt = stand(z);
  if (ziel.dataset.stand === jetzt) {
    // Nur die Schrift nachführen: Ein Neubau würde einen Tipp mitten im Druck schlucken.
    for (const el of /** @type {NodeListOf<HTMLElement>} */ (ziel.querySelectorAll("[data-wagen]"))) {
      const text = zielText(z.wagen[Number(el.dataset.wagen)]);
      const klein = /** @type {HTMLElement} */ (el.querySelector("small"));
      if (klein.textContent !== text) klein.textContent = text;
    }
    return;
  }
  ziel.dataset.stand = jetzt;
  const { zug } = z;
  const ort = ORTE.find((o) => o.id === zug.ort);
  if (!ort || wahl >= ort.gleise.length) wahl = 0;
  const neu = () => zeigeLeiste(ziel, z);
  const titel = ort ? ort.name : "Unterwegs";
  ziel.replaceChildren(
    h("h2", { class: "eb-titel" }, titel),
    zugReihe(z, neu),
    ...(ort ? ort.gleise.map((_, g) => gleisReihe(z, ort.id, g, ort.gleise.length, neu)) : []),
  );
}
