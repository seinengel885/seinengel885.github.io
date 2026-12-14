/* Untere Leiste: der Zug und die Stumpfgleise des Ortes als Wagenreihen.
   Die Kupplung vor einem Wagen trennt bzw. holt alles von diesem Wagen bis zum Ende der Reihe. */
import { h } from "../shared/js/dom.js";
import { toast } from "../shared/js/toast.js";
import { WARENFARBE } from "./farben.js";
import { richtungsPfeil } from "./geometrie.js";
import { gleisAngebot, kaufeGleis, kaufePlatz, platzAngebot } from "./kauf.js";
import { abkoppeln, ankoppeln, richtungPasst } from "./logik.js";
import { gleiseAm, maxPlaetze, ORTE, plaetze, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

const SCHERE = "✂";
const KUPPELN = "⛓";
const FALSCH = "Dieses Gleis zweigt in die andere Richtung ab.";

/** @param {string} id */
const ortKurz = (id) => ORTE.find((o) => o.id === id)?.kurz ?? id;

/** Angezeigtes Gleis; die Nummer hinter dem letzten ist „neues Gleis bauen“. */
let wahl = 0;
/** Halt, für den `wahl` zuletzt von selbst gesetzt wurde. */
let gewaehltFuer = "";
/** Spiel, zu dem die Wahl gehört („Neu beginnen“ tauscht es aus). @type {Spiel|null} */
let gewaehltIn = null;
/** Nach einem Gleisbau liegt „+ Stellplatz“ unter dem Finger: Ein Doppeltipp soll nichts kaufen. */
let gebautUm = Number.NEGATIVE_INFINITY;

const PFEILNAME = { "↑": "oben", "↓": "unten", "←": "links", "→": "rechts" };

/** Was sich am Ort noch bauen lässt, je Fahrtrichtung. @param {Spiel} z @param {string} ort */
const baubar = (z, ort) =>
  /** @type {const} */ (["+", "-"]).flatMap((richtung) => {
    const angebot = gleisAngebot(z, ort, richtung);
    return angebot ? [{ richtung, ...angebot }] : [];
  });

/** Ort, für den gerade ein neues Gleis zur Wahl steht (für die Vorschau im Feld). @param {Spiel} z */
export function bauOrt(z) {
  const { ort } = z.zug;
  return ort && gewaehltFuer.startsWith(`${ort} `) && wahl >= gleiseAm(z, ort).length ? ort : null;
}

/**
 * Ziel, bei einem angefangenen Wagen mit Ladestand in Zehnerschritten.
 * @param {import("./welt.js").Wagen} w
 */
function zielText(w) {
  if (!w.ladung) return "leer";
  const { anteil, nach } = w.ladung;
  if (anteil >= 1) return ortKurz(nach);
  return `${ortKurz(nach)} ${Math.min(90, Math.max(10, Math.round(anteil * 10) * 10))}%`;
}

/**
 * Voll beladen ist die ganze Kachel farbig. Beim Be- und Entladen wird sie hell und unten steht ein Balken,
 * der wächst bzw. abschmilzt.
 * @param {HTMLElement} el @param {import("./welt.js").Wagen} w
 */
function zeigeStand(el, w) {
  const anteil = w.ladung?.anteil ?? 0;
  const teil = !!w.ladung && anteil < 1;
  const farbe = WARENFARBE[w.typ];
  const voll = !!w.ladung && !teil;
  el.classList.toggle("eb-wagen--teil", teil);
  el.style.setProperty("--eb-farbe", voll ? farbe.voll : farbe.leer);
  el.style.setProperty("--eb-rand", farbe.voll);
  el.style.setProperty("--eb-schrift", voll ? farbe.schrift : "#222");
  el.style.setProperty("--eb-anteil", `${Math.round(anteil * 100)}%`);
  const klein = /** @type {HTMLElement} */ (el.querySelector("small"));
  const text = zielText(w);
  if (klein.textContent !== text) klein.textContent = text;
}

/** @param {Spiel} z @param {number} id */
function kachel(z, id) {
  const w = z.wagen[id];
  const el = h(
    "span",
    {
      class: w.ladung ? "eb-wagen" : "eb-wagen eb-wagen--leer",
      title: `${WAREN[w.typ].name}: ${zielText(w)}`,
      "data-wagen": id,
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

/** @param {Spiel} z @param {() => void} fertig */
function zugReihe(z, fertig) {
  const { zug } = z;
  // Ohne angezeigtes Gleis (beim Bauen) wird nicht gekuppelt.
  const ort = zug.manoever || !zug.ort || wahl >= gleiseAm(z, zug.ort).length ? null : zug.ort;
  const liegen = ort ? z.gleise[`${ort}:${wahl}`].length : 0;
  const falsch = !!ort && !richtungPasst(z, wahl);
  return h(
    "div",
    { class: "eb-reihe", "data-reihe": "zug" },
    h("span", { class: "eb-lok" }, "Lok"),
    ...zug.wagen.flatMap((id, i) => {
      const passt = !!ort && !falsch && liegen + zug.wagen.length - i <= plaetze(z, ort, wahl);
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

/**
 * Die Marke links schaltet zum nächsten Gleis des Orts, am Ende zum Bauen.
 * @param {Spiel} z @param {string} ort @param {string} name @param {string} oben @param {string} unten @param {() => void} fertig
 */
function marke(z, ort, name, oben, unten, fertig) {
  const knopf = h(
    "button",
    { type: "button", class: "eb-marke eb-marke--an", "aria-label": name },
    h("b", {}, oben),
    h("small", {}, unten),
  );
  knopf.addEventListener("click", () => {
    const anzahl = gleiseAm(z, ort).length + (baubar(z, ort).length ? 1 : 0);
    if (anzahl < 2) return toast("Hier gibt es nur ein Gleis.");
    wahl = (wahl + 1) % anzahl;
    fertig();
  });
  return knopf;
}

/** Je Richtung, in der noch ein Gleis hinpasst, ein Knopf. @param {Spiel} z @param {string} ort @param {() => void} fertig */
function bauReihe(z, ort, fertig) {
  const knoepfe = baubar(z, ort).map(({ richtung, preis, moeglich }) => {
    const pfeil = richtungsPfeil(ort, richtung);
    const knopf = h(
      "button",
      {
        type: "button",
        class: moeglich ? "eb-mehr eb-bau" : "eb-mehr eb-bau eb-mehr--nein",
        "aria-label": `Gleis für Fahrt nach ${PFEILNAME[pfeil]} bauen für ${preis} Euro`,
      },
      h("b", {}, pfeil),
      h("small", {}, `${preis} €`),
    );
    knopf.addEventListener("click", () => {
      if (!kaufeGleis(z, ort, richtung))
        return toast(z.zug.manoever ? "Erst zu Ende rangieren." : "Dafür reicht das Geld nicht.");
      wahl = gleiseAm(z, ort).length - 1;
      gebautUm = performance.now();
      fertig();
    });
    return knopf;
  });
  return h(
    "div",
    { class: "eb-reihe eb-reihe--gleis", "data-reihe": "bau" },
    marke(z, ort, "Neues Gleis, weiterschalten", "+", "Gleis", fertig),
    h("span", { class: "eb-hinweis" }, "Bauen für Fahrt"),
    ...knoepfe,
  );
}

/** @param {Spiel} z @param {string} ort @param {number} g @param {() => void} fertig */
function gleisReihe(z, ort, g, fertig) {
  const ids = z.gleise[`${ort}:${g}`];
  const hat = plaetze(z, ort, g);
  const angebot = platzAngebot(z, ort, g);
  let mehr = null;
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
      if (performance.now() - gebautUm < 600) return;
      if (!kaufePlatz(z, ort, g))
        return toast(z.zug.manoever ? "Erst zu Ende rangieren." : "Dafür reicht das Geld nicht.");
      fertig();
    });
  }
  const frei = Math.max(0, hat - ids.length);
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
    marke(
      z,
      ort,
      `Gleis ${g + 1}, ${hat} von ${maxPlaetze(ort)} Plätzen`,
      `G${g + 1}`,
      `${hat}/${maxPlaetze(ort)}`,
      fertig,
    ),
    h("span", { class: "eb-rest" }),
    ...Array.from({ length: frei }, () => h("span", { class: "eb-frei" })),
    ...wagen.reverse().flat(),
    h("span", { class: "eb-prellbock" }),
    mehr,
  );
}

/** Was sich in der Leiste ändern kann; nur dann wird neu gebaut (sonst gingen Tipps verloren). @param {Spiel} z */
function stand(z) {
  const { zug } = z;
  const reihen = [zug.wagen, ...(zug.ort ? gleiseAm(z, zug.ort).map((_, g) => z.gleise[`${zug.ort}:${g}`]) : [])];
  const wagen = reihen.map((ids) => ids.map((id) => `${id}${z.wagen[id].ladung?.nach ?? "-"}`).join());
  const da = !!zug.ort && wahl < gleiseAm(z, zug.ort).length;
  const angebot = zug.ort && da ? platzAngebot(z, zug.ort, wahl) : null;
  const bau = zug.ort ? baubar(z, zug.ort).map((a) => a.moeglich) : [];
  const platz = [z.stufe, z.mehr, z.gebaut, angebot?.moeglich, bau];
  return JSON.stringify([zug.ort, zug.ort && zug.spur.at(-1), !!zug.manoever, z.kraft, platz, wahl, wagen]);
}

/** @param {HTMLElement} ziel @param {Spiel} z */
export function zeigeLeiste(ziel, z) {
  // Bei der Ankunft ist das Gleis gewählt, das zur Fahrtrichtung passt; danach gilt der Tipp.
  const halt = z.zug.ort ? `${z.zug.ort} ${z.zug.spur.at(-1)}` : "";
  if (halt !== gewaehltFuer || z !== gewaehltIn) {
    gewaehltFuer = halt;
    gewaehltIn = z;
    const passend = z.zug.ort ? gleiseAm(z, z.zug.ort).findIndex((_, g) => richtungPasst(z, g)) : -1;
    wahl = Math.max(0, passend);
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
  const anzahl = ort ? gleiseAm(z, ort.id).length : 0;
  if (!ort || wahl > anzahl || (wahl === anzahl && !baubar(z, ort.id).length)) wahl = 0;
  const neu = () => zeigeLeiste(ziel, z);
  const titel = ort ? ort.name : "Unterwegs";
  ziel.replaceChildren(
    h("h2", { class: "eb-titel" }, titel),
    zugReihe(z, neu),
    ...(ort ? [wahl < anzahl ? gleisReihe(z, ort.id, wahl, neu) : bauReihe(z, ort.id, neu)] : []),
  );
}
