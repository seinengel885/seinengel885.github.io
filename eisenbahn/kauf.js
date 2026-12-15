/* Was sich mit dem verdienten Geld freischalten lässt. Neue Wagen werden auf den Rangierbahnhof geliefert. */

import { groesse } from "./fracht.js";
import { neuerWagen } from "./logik.js";
import { gleiseAm, MAX_KRAFT, maxJeRichtung, maxPlaetze, ORTE, offen, plaetze, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./welt.js").Ware} Ware */
/** @typedef {{ id: string, name: string, preis: number, moeglich: boolean, grund: string }} Angebot */

/** Rangiergleis mit freiem Platz, an dem gerade nicht rangiert wird. @param {Spiel} z */
const freiesGleis = (z) =>
  [...gleiseAm(z, "rangier").keys()].find(
    (i) =>
      z.gleise[`rangier:${i}`].length < plaetze(z, "rangier", i) &&
      !(z.zug.ort === "rangier" && z.zug.manoever?.gleis === i),
  );

/** @param {Spiel} z @param {Ware} typ */
function liefere(z, typ) {
  const gleis = freiesGleis(z);
  if (gleis !== undefined) z.gleise[`rangier:${gleis}`].push(neuerWagen(z, typ));
}

/** @type {Record<Ware, { wagen: string, preis: number }>} */
const WAGENPREISE = {
  P: { wagen: "Personenwagen", preis: 150 },
  K: { wagen: "Kornwagen", preis: 150 },
  H: { wagen: "Holzwagen", preis: 200 },
  C: { wagen: "Kohlewagen", preis: 250 },
};

/** Größte Ausbaustufe eines Ortes; der Preis steigt von Stufe zu Stufe, mehr Nachfrage und Lager sind der Lohn. */
const MAX_GROESSE = 4;
const ORT_PREISE = [500, 1200, 2500];

/** @param {Spiel} z */
function sortiment(z) {
  const platz = freiesGleis(z) !== undefined;
  const voll = "Rangiergleise voll";
  const ausbau = [
    {
      id: "kraft",
      name: `Stärkere Lok (${z.kraft + 1} Wagen)`,
      preis: 300 * (z.kraft - 2),
      da: true,
      zeigen: z.kraft < MAX_KRAFT,
      kauf: () => void z.kraft++,
    },
    {
      id: "tempo",
      name: "Schnellere Lok",
      preis: 250 * (z.tempo + 1),
      da: true,
      zeigen: z.tempo < 4,
      kauf: () => void z.tempo++,
    },
    {
      id: "zeche",
      name: "Zeche anschließen, mit Kohlewagen",
      preis: 600,
      da: platz,
      zeigen: !z.zeche,
      kauf: () => {
        z.zeche = true;
        liefere(z, "C");
      },
    },
  ];
  const wagen = /** @type {Ware[]} */ (Object.keys(WAREN)).map((t) => ({
    id: `wagen${t}`,
    name: WAGENPREISE[t].wagen,
    preis: WAGENPREISE[t].preis,
    da: platz,
    zeigen: t !== "C" || z.zeche,
    kauf: () => liefere(z, t),
  }));
  const orte = ORTE.filter((o) => o.id !== "rangier" && offen(z, o.id) && groesse(z, o.id) < MAX_GROESSE).map((o) => ({
    id: `ausbau:${o.id}`,
    name: `${o.name} ausbauen (Stufe ${groesse(z, o.id) + 1})`,
    preis: ORT_PREISE[groesse(z, o.id) - 1],
    da: true,
    zeigen: true,
    kauf: () => {
      z.ausbau ??= {};
      z.ausbau[o.id] = (z.ausbau[o.id] ?? 0) + 1;
    },
  }));
  return [...ausbau, ...wagen, ...orte].filter((a) => a.zeigen).map((a) => ({ ...a, grund: a.da ? "" : voll }));
}

/** @param {Spiel} z @returns {Angebot[]} */
export function angebote(z) {
  return sortiment(z).map(({ id, name, preis, da, grund }) => ({
    id,
    name,
    preis,
    moeglich: da && z.geld >= preis,
    grund,
  }));
}

/** @param {Spiel} z @param {string} id */
export function kaufe(z, id) {
  const a = sortiment(z).find((x) => x.id === id);
  if (!a?.da || z.geld < a.preis) return false;
  z.geld -= a.preis;
  a.kauf();
  return true;
}

/**
 * Angebot für einen weiteren Stellplatz; `null`, wenn das Gleis schon ganz ausgebaut ist.
 * @param {Spiel} z @param {string} ort @param {number} gleis
 */
export function platzAngebot(z, ort, gleis) {
  const hat = plaetze(z, ort, gleis);
  if (hat >= maxPlaetze(ort)) return null;
  // Der zweite Platz ist günstig, jeder weitere kostet mehr.
  const preis = 100 * hat;
  // Beim Rangieren darf der Prellbock nicht wandern.
  return { preis, moeglich: z.geld >= preis && !z.zug.manoever };
}

/** Verlängert das Gleis um einen Platz. @param {Spiel} z @param {string} ort @param {number} gleis */
export function kaufePlatz(z, ort, gleis) {
  const a = platzAngebot(z, ort, gleis);
  if (!a?.moeglich) return false;
  z.geld -= a.preis;
  z.mehr ??= {};
  z.mehr[`${ort}:${gleis}`] = (z.mehr[`${ort}:${gleis}`] ?? 0) + 1;
  return true;
}

/**
 * Angebot für ein weiteres Stumpfgleis in Fahrtrichtung `richtung`; `null`, wenn dort keines mehr hinpasst.
 * @param {Spiel} z @param {string} ort @param {"+"|"-"} richtung
 */
export function gleisAngebot(z, ort, richtung) {
  if (!offen(z, ort) || gleiseAm(z, ort).filter((g) => g.richtung === richtung).length >= maxJeRichtung(ort, richtung))
    return null;
  const preis = 300 * ((z.gebaut?.[ort]?.length ?? 0) + 1);
  // Während des Rangierens wird nicht gebaut.
  return { preis, moeglich: z.geld >= preis && !z.zug.manoever };
}

/** Baut das Gleis; es bekommt die nächste Nummer am Ort. @param {Spiel} z @param {string} ort @param {"+"|"-"} richtung */
export function kaufeGleis(z, ort, richtung) {
  const a = gleisAngebot(z, ort, richtung);
  if (!a?.moeglich) return false;
  z.geld -= a.preis;
  z.gleise[`${ort}:${gleiseAm(z, ort).length}`] = [];
  z.gebaut ??= {};
  z.gebaut[ort] = [...(z.gebaut[ort] ?? []), richtung];
  return true;
}
