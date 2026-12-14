/* Was sich mit dem verdienten Geld freischalten lässt. Neue Wagen werden auf den Rangierbahnhof geliefert. */
import { neuerWagen } from "./logik.js";
import { MAX_KRAFT, MAX_STUFE, plaetze, WAREN } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./welt.js").Ware} Ware */
/** @typedef {{ id: string, name: string, preis: number, moeglich: boolean, grund: string }} Angebot */

/** Rangiergleis mit freiem Platz, an dem gerade nicht rangiert wird. @param {Spiel} z */
const freiesGleis = (z) =>
  [0, 1].find(
    (i) =>
      z.gleise[`rangier:${i}`].length < plaetze(z, "rangier") &&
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
      zeigen: z.tempo < 2,
      kauf: () => void z.tempo++,
    },
    {
      id: "gleise",
      name: "Längere Abstellgleise",
      preis: 400 * (z.stufe + 1),
      da: true,
      zeigen: z.stufe < MAX_STUFE,
      kauf: () => void z.stufe++,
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
  return [...ausbau, ...wagen].filter((a) => a.zeigen).map((a) => ({ ...a, grund: a.da ? "" : voll }));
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
