/* Reihen der unteren Leiste: der Zug und das gewählte Stumpfgleis als Wagenreihen mit festen Plätzen.
   Die Kupplung vor einem Wagen trennt bzw. holt alles von diesem Wagen bis zum Ende der Reihe. */
import { h } from "../shared/js/dom.js";
import { toast } from "../shared/js/toast.js";
import { WARENFARBE } from "./farben.js";
import { arbeitet } from "./fracht.js";
import { richtungsPfeil } from "./geometrie.js";
import { gleisAngebot, kaufeGleis, kaufePlatz, platzAngebot } from "./kauf.js";
import { abkoppeln, ankoppeln } from "./logik.js";
import { gleiseAm, MAX_KRAFT, maxPlaetze, ORTE, plaetze, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

const SCHERE = "✂";
const KUPPELN = "⛓";
const PFEILNAME = { "↑": "oben", "↓": "unten", "←": "links", "→": "rechts" };

/** @param {string} id */
const ortKurz = (id) => ORTE.find((o) => o.id === id)?.kurz ?? id;

/** Ziel des Wagens oder „leer“. @param {import("./welt.js").Wagen} w */
function zielText(w) {
  return w.ladung ? ortKurz(w.ladung.nach) : "leer";
}

/**
 * Voll beladen ist die ganze Kachel farbig, angefangen hell. Nur beim Laden und Entladen steht unten ein Balken,
 * der wächst bzw. abschmilzt.
 * @param {HTMLElement} el @param {import("./welt.js").Wagen} w
 */
export function zeigeStand(el, w) {
  const anteil = w.ladung?.anteil ?? 0;
  const teil = !!w.ladung && anteil < 1;
  const farbe = WARENFARBE[w.typ];
  const voll = !!w.ladung && !teil;
  el.classList.toggle("eb-wagen--teil", teil);
  el.classList.toggle("eb-wagen--aktiv", !!el.dataset.ort && arbeitet(w, el.dataset.ort));
  el.style.setProperty("--eb-farbe", voll ? farbe.voll : farbe.leer);
  el.style.setProperty("--eb-rand", farbe.voll);
  el.style.setProperty("--eb-schrift", voll ? farbe.schrift : "#222");
  el.style.setProperty("--eb-anteil", `${Math.round(anteil * 100)}%`);
  const klein = /** @type {HTMLElement} */ (el.querySelector("small"));
  const text = zielText(w);
  if (klein.textContent !== text) klein.textContent = text;
}

/** @param {Spiel} z @param {number} id @param {string|null} ort Ort, an dem der Wagen steht und lädt */
function kachel(z, id, ort) {
  const w = z.wagen[id];
  const el = h(
    "span",
    {
      class: w.ladung ? "eb-wagen" : "eb-wagen eb-wagen--leer",
      title: `${WAREN[w.typ].name}: ${zielText(w)}`,
      "data-wagen": id,
      "data-ort": ort ?? "",
    },
    h("b", {}, WAREN[w.typ].kurz),
    h("small", {}),
  );
  zeigeStand(el, w);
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

const fuge = () => h("span", { class: "eb-fuge" });
const frei = () => h("span", { class: "eb-frei" });
const gesperrt = () => h("span", { class: "eb-gesperrt" });

/**
 * Der Zug mit allen Plätzen der Lok: belegt, frei und noch nicht freigeschaltet.
 * @param {Spiel} z @param {number|null} gleis gewähltes Stumpfgleis, an dem gekuppelt wird
 * @param {() => void} fertig
 */
export function zugReihe(z, gleis, fertig) {
  const { zug } = z;
  const ort = zug.manoever || !zug.ort || gleis === null ? null : zug.ort;
  const liegen = ort && gleis !== null ? z.gleise[`${ort}:${gleis}`].length : 0;
  const haelt = zug.manoever ? null : zug.ort;
  return h(
    "div",
    { class: "eb-reihe", "data-reihe": "zug" },
    h("span", { class: "eb-lok" }, "Lok"),
    ...zug.wagen.flatMap((id, i) => {
      const passt = !!ort && gleis !== null && liegen + zug.wagen.length - i <= plaetze(z, ort, gleis);
      const knopf =
        ort && gleis !== null
          ? kupplung(SCHERE, "Ab hier abkuppeln", passt, "Auf dem Gleis ist nicht genug Platz.", () => {
              abkoppeln(z, i, gleis);
              fertig();
            })
          : fuge();
      return [knopf, kachel(z, id, haelt)];
    }),
    ...Array.from({ length: Math.max(0, z.kraft - zug.wagen.length) }, () => [fuge(), frei()]).flat(),
    ...Array.from({ length: MAX_KRAFT - z.kraft }, () => [fuge(), gesperrt()]).flat(),
  );
}

/**
 * Die Marke links schaltet zum nächsten erreichbaren Gleis, am Ende zum Bauen.
 * @param {string} name @param {string} oben @param {string} unten @param {() => void} schalte
 */
function marke(name, oben, unten, schalte) {
  const knopf = h(
    "button",
    { type: "button", class: "eb-marke eb-marke--an", "aria-label": name },
    h("b", {}, oben),
    h("small", {}, unten),
  );
  knopf.addEventListener("click", schalte);
  return knopf;
}

/**
 * Ein Knopf zum Bauen eines Gleises in der Fahrtrichtung des Zuges.
 * @param {Spiel} z @param {string} ort @param {"+"|"-"} richtung @param {() => void} schalte @param {() => void} gebaut
 */
export function bauReihe(z, ort, richtung, schalte, gebaut) {
  const angebot = gleisAngebot(z, ort, richtung);
  const pfeil = richtungsPfeil(ort, richtung);
  const knopf = h(
    "button",
    {
      type: "button",
      class: angebot?.moeglich ? "eb-mehr eb-bau" : "eb-mehr eb-bau eb-mehr--nein",
      "aria-label": `Gleis für Fahrt nach ${PFEILNAME[pfeil]} bauen für ${angebot?.preis} Euro`,
    },
    h("b", {}, pfeil),
    h("small", {}, `${angebot?.preis} €`),
  );
  knopf.addEventListener("click", () => {
    if (!kaufeGleis(z, ort, richtung))
      return toast(z.zug.manoever ? "Erst zu Ende rangieren." : "Dafür reicht das Geld nicht.");
    gebaut();
  });
  return h(
    "div",
    { class: "eb-reihe eb-reihe--gleis", "data-reihe": "bau" },
    marke("Neues Gleis, weiterschalten", "+", "Gleis", schalte),
    h("span", { class: "eb-hinweis" }, "Neues Gleis bauen, Fahrt"),
    knopf,
  );
}

/**
 * Das gewählte Stumpfgleis: Prellbock rechts, davon aus gefüllt; links freie und noch nicht gekaufte Plätze.
 * @param {Spiel} z @param {string} ort @param {number} g @param {() => void} schalte @param {() => void} fertig
 * @param {() => void} gekauft
 */
export function gleisReihe(z, ort, g, schalte, fertig, gekauft) {
  const ids = z.gleise[`${ort}:${g}`];
  const hat = plaetze(z, ort, g);
  const max = maxPlaetze(ort);
  const angebot = platzAngebot(z, ort, g);
  // Der erste gesperrte Platz ist der Knopf zum Dazukaufen.
  let mehr = gesperrt();
  if (angebot) {
    mehr = h(
      "button",
      {
        type: "button",
        class: angebot.moeglich ? "eb-mehr" : "eb-mehr eb-mehr--nein",
        "aria-label": `Stellplatz dazukaufen für ${angebot.preis} Euro`,
      },
      h("b", {}, "+"),
      h("small", {}, `${angebot.preis} €`),
    );
    mehr.addEventListener("click", () => {
      if (!kaufePlatz(z, ort, g))
        return toast(z.zug.manoever ? "Erst zu Ende rangieren." : "Dafür reicht das Geld nicht.");
      gekauft();
    });
  }
  // Rechts ist der Prellbock: Die Reihe füllt sich von rechts, die Kupplung rechts vom Wagen holt ihn
  // samt allen links davon.
  const wagen = ids.map((id, i) => {
    // Während des Rangierens nimmt die Lok nichts an.
    if (z.zug.manoever) return [kachel(z, id, ort), fuge()];
    const passt = z.zug.wagen.length + ids.length - i <= z.kraft;
    const knopf = kupplung(KUPPELN, "Ab hier ankuppeln", passt, `Die Lok zieht nur ${z.kraft} Wagen.`, () => {
      ankoppeln(z, g, ids.length - i);
      fertig();
    });
    return [kachel(z, id, ort), knopf];
  });
  const nr = gleiseAm(z, ort)[g].nr + 1;
  return h(
    "div",
    { class: "eb-reihe eb-reihe--gleis", "data-reihe": `gleis${g}` },
    marke(`Gleis ${nr}, ${hat} von ${max} Plätzen`, `G${nr}`, `${hat}/${max}`, schalte),
    h("span", { class: "eb-rest" }),
    ...Array.from({ length: Math.max(0, max - hat - 1) }, () => [gesperrt(), fuge()]).flat(),
    ...(hat < max ? [mehr, fuge()] : []),
    ...Array.from({ length: Math.max(0, hat - ids.length) }, () => [frei(), fuge()]).flat(),
    ...wagen.reverse().flat(),
    h("span", { class: "eb-prellbock" }),
  );
}
