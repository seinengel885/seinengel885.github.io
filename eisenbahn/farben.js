/* Farben des Spielfelds und der Waren. Canvas kann keine CSS-Variablen nutzen, darum stehen sie hier. */

/** @type {Record<import("./welt.js").Ware, { voll: string, leer: string, schrift: string }>} */
export const WARENFARBE = {
  P: { voll: "#3b7dd8", leer: "#d3e3f8", schrift: "#fff" },
  K: { voll: "#e9a81c", leer: "#fbeac2", schrift: "#3a2700" },
  H: { voll: "#8a5a2b", leer: "#e6d3c0", schrift: "#fff" },
  C: { voll: "#3a3f45", leer: "#cfd3d8", schrift: "#fff" },
};

/** @param {string} a @param {string} b */
const mische = (a, b) => {
  const teil = (/** @type {string} */ f, /** @type {number} */ i) => Number.parseInt(f.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round((teil(a, i) + teil(b, i)) / 2)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

/**
 * Drei Stände: leer (kein Frachtbrief), halb (wird be- oder entladen), voll (fertig, abfahrbereit).
 * @param {import("./welt.js").Wagen} w
 */
export function wagenFarbe(w) {
  const f = WARENFARBE[w.typ];
  const anteil = w.ladung?.anteil ?? 0;
  if (!w.ladung) return { fuell: f.leer, rand: f.voll, schrift: "#222" };
  if (anteil < 1) return { fuell: mische(f.leer, f.voll), rand: f.voll, schrift: "#222" };
  return { fuell: f.voll, rand: f.voll, schrift: f.schrift };
}

export const LAND = {
  wiese: "#cfe3b4",
  acker: "#e6d58f",
  wasser: "#a9d3e6",
  baum: "#4f8a4a",
  baumHell: "#6fa862",
  schotter: "#b9ad97",
  schiene: "#4a433a",
  schwelle: "#8a7560",
  bahnsteig: "#f2ece0",
  wand: "#fbf6ea",
  dach: "#c25b45",
  holz: "#8a5a2b",
  stein: "#8d9096",
  lok: "#b8362b",
  lokDach: "#2c2f33",
  tinte: "#22301f",
  rauch: "#ffffff",
  signalArm: "#c0392b",
  halt: "#d62d20",
  fahrt: "#1f9d4c",
  schild: "rgba(255, 255, 255, 0.85)",
};
