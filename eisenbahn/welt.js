/* Feste Werte der Welt und die gemeinsamen Typen. Längen in Gleiseinheiten; ein Fahrzeug ist WAGEN_LAENGE lang.
   Jeder Ort liegt an einer Kante des Netzes; seine Stumpfgleise zweigen je in eine feste Fahrtrichtung ab. */

/** @typedef {"P"|"K"|"H"|"C"} Ware Personen, Korn, Holz, Kohle; zugleich der Wagentyp */
/** @typedef {{ von: string, nach: string, ware: Ware }} Fracht */
/**
 * Ladestand `anteil` von 0 bis 1. `menge` und `wert` stehen ab Beginn des Entladens fest.
 * @typedef {Fracht & { seit: number, anteil: number, menge?: number, wert?: number }} Ladung
 */
/** @typedef {{ id: number, typ: Ware, ladung: Ladung|null }} Wagen */
/** @typedef {{ art: "ab"|"an", gleis: number, anzahl: number, zurueck: boolean }} Manoever */
/**
 * `spur` sind die befahrenen Stücke, `w` der Weg der Lok im letzten; `u` ist ihr Abstand zur Weiche beim Rangieren.
 * @typedef {{ wagen: number[], spur: string[], w: number, u: number, ort: string|null, fahrt: "voll"|"stopp",
 *   pfeil: "links"|"rechts"|null, manoever: Manoever|null }} Zug
 */
/**
 * Abstellgleise eines Orts für eine Fahrtrichtung: Weiche ab Anfang des Kantenkerns, `seite` in Fahrtrichtung
 * (1 rechts, -1 links). Mit `form` biegt das Gleis nach so vielen Einheiten im rechten Winkel ab (Radius
 * `radius`), sonst läuft es neben der Strecke her. Jeder Ort hat für beide Richtungen feste Plätze; von Anfang an
 * liegen die in `gleise` genannten, weitere baut der Spieler (`Spiel.gebaut`).
 * @typedef {{ weiche: number, seite: 1|-1, form?: number, radius?: number }} Faecher
 */
/**
 * @typedef {{ id: string, kurz: string, name: string, kante: string, gleise: ("+"|"-")[],
 *   faecher: Record<"+"|"-", Faecher> }} Ort
 */
/**
 * @typedef {object} Spiel
 * @property {Zug} zug
 * @property {Record<number, Wagen>} wagen
 * @property {Record<string, number[]>} gleise je `ort:nr`, vom Prellbock zur Weiche
 * @property {Fracht[]} warten
 * @property {number[]} takt Sekunden bis zur nächsten Fracht je Strecke
 * @property {Record<string, number>} geliefert Wagenladungen je Ort
 * @property {number} zeit
 * @property {number} geld
 * @property {number} kraft höchste Wagenzahl der Lok
 * @property {number} tempo gekaufte Tempo-Stufen
 * @property {number} stufe Verlängerungen aller Stumpfgleise aus früheren Fassungen
 * @property {Record<string, number>} [mehr] zugekaufte Stellplätze je `ort:nr`
 * @property {Record<string, ("+"|"-")[]>} [gebaut] selbst gebaute Stumpfgleise je Ort, in Bau-Reihenfolge
 * @property {boolean} zeche
 * @property {boolean} [flaute] keine neue Nachfrage (Tests)
 */

export const WAGEN_LAENGE = 16;
/** Lok-Position hinter der Weiche (im Ortsmaß `u`), wenn der Zug zum Rangieren am Ort steht. */
export const HALT = 100;
/** Weg vom Weichenpunkt bis zum ersten Stellplatz. */
export const UEBERGANG = 20;

export const ORTE = /** @type {Ort[]} */ ([
  {
    id: "stadt",
    kurz: "Stadt",
    name: "Stadt",
    kante: "NW",
    gleise: ["+"],
    faecher: { "+": { weiche: 186, seite: 1 }, "-": { weiche: 130, seite: -1 } },
  },
  {
    id: "forst",
    kurz: "Forst",
    name: "Forst",
    kante: "SW",
    gleise: ["-"],
    faecher: { "+": { weiche: 90, seite: -1 }, "-": { weiche: 106, seite: -1 } },
  },
  {
    id: "rangier",
    kurz: "Rangier",
    name: "Rangierbahnhof",
    kante: "N",
    gleise: ["+", "-"],
    faecher: { "+": { weiche: 66, seite: -1, form: 24, radius: 52 }, "-": { weiche: 118, seite: 1 } },
  },
  {
    id: "dorf",
    kurz: "Dorf",
    name: "Dorf",
    kante: "SO",
    gleise: ["+"],
    faecher: { "+": { weiche: 82, seite: -1 }, "-": { weiche: 146, seite: -1 } },
  },
  {
    id: "zeche",
    kurz: "Zeche",
    name: "Zeche",
    kante: "W",
    gleise: ["+"],
    faecher: { "+": { weiche: 50, seite: -1, form: 24 }, "-": { weiche: 50, seite: 1, form: 24 } },
  },
  {
    id: "saege",
    kurz: "Säge",
    name: "Sägewerk",
    kante: "NO",
    gleise: ["+"],
    faecher: { "+": { weiche: 162, seite: -1 }, "-": { weiche: 106, seite: -1 } },
  },
]);

/** Weiche des Rangierbahnhofs in Richtung `+`: Dort beginnt das Spiel. */
export const SW = ORTE[2].faecher["+"].weiche;

/** @type {Record<Ware, { name: string, kurz: string, lohn: number, dauer: number }>} */
export const WAREN = {
  P: { name: "Fahrgäste", kurz: "Gäste", lohn: 10, dauer: 2 },
  K: { name: "Korn", kurz: "Korn", lohn: 20, dauer: 6 },
  H: { name: "Holz", kurz: "Holz", lohn: 35, dauer: 12 },
  C: { name: "Kohle", kurz: "Kohle", lohn: 60, dauer: 20 },
};

/** Strecken mit Abstand der Nachfrage in Sekunden. */
export const STRECKEN = /** @type {(Fracht & { takt: number })[]} */ ([
  { von: "stadt", nach: "dorf", ware: "P", takt: 22 },
  { von: "dorf", nach: "stadt", ware: "P", takt: 24 },
  { von: "saege", nach: "stadt", ware: "P", takt: 60 },
  { von: "dorf", nach: "stadt", ware: "K", takt: 30 },
  { von: "forst", nach: "saege", ware: "H", takt: 34 },
  { von: "zeche", nach: "saege", ware: "C", takt: 48 },
  { von: "zeche", nach: "stadt", ware: "C", takt: 56 },
  { von: "stadt", nach: "saege", ware: "P", takt: 60 },
]);

export const MAX_WARTEN = 4;
/** Sekunden ab dem Beladen, in denen es den Eilzuschlag gibt. */
export const EILZEIT = 90;
export const MAX_KRAFT = 5;

/** @param {string} ort */
export const ortNummer = (ort) => ORTE.findIndex((o) => o.id === ort);
/**
 * Maße am Ort in Fahrtrichtung `richtung`: Weiche, Halt der Lok dahinter und Weg bis zum ersten Stellplatz.
 * @param {string} ort @param {"+"|"-"} [richtung]
 */
export const masse = (ort, richtung) => {
  const o = ORTE[ortNummer(ort)];
  return { weiche: o.faecher[richtung ?? o.gleise[0]].weiche, halt: HALT, vorlauf: UEBERGANG };
};
/**
 * Wo die Lok in Fahrtrichtung `richtung` am Ort hält (Weg im Kantenkern): hinter der Weiche dieser Richtung.
 * @param {Ort} ort @param {"+"|"-"} richtung
 */
export const haltAm = (ort, richtung) => ort.faecher[richtung].weiche + HALT;

/** So viele Stumpfgleise passen je Fahrtrichtung an den Ort. @param {string} ort */
export const maxJeRichtung = (ort) => (ort === "rangier" ? 3 : 2);

/**
 * Stumpfgleise eines Orts in der Reihenfolge ihrer Nummern (`ort:nr`). `nr` zählt im Fächer der Richtung von der
 * Strecke weg.
 * @param {Spiel} z @param {string} ort
 */
export function gleiseAm(z, ort) {
  const richtungen = [...ORTE[ortNummer(ort)].gleise, ...(z.gebaut?.[ort] ?? [])];
  return richtungen.map((richtung, g) => ({
    richtung,
    nr: richtungen.slice(0, g).filter((r) => r === richtung).length,
  }));
}

/** Ist der Ort befahrbar? @param {Spiel} z @param {string} ort */
export const offen = (z, ort) => ort !== "zeche" || z.zeche;

/** Stelle jedes Orts im Feld: Bild und Schild. */
export const PLATZ = /** @type {Record<string, [number, number]>} */ ({
  stadt: [86, 98],
  forst: [82, 536],
  rangier: [168, 196],
  dorf: [300, 382],
  zeche: [142, 300],
  saege: [322, 130],
});

/** Maß für die Bezahlung, getrennt von der Zeichnung: Ein verschobenes Bild ändert keinen Lohn. */
const LAGE = /** @type {Record<string, [number, number]>} */ ({
  stadt: [90, 80],
  forst: [92, 455],
  rangier: [188, 205],
  dorf: [284, 322],
  zeche: [166, 318],
  saege: [312, 96],
});

/** Abstand zweier Orte in Stufen von 1 (nah) bis 4. @param {string} a @param {string} b */
export function entfernung(a, b) {
  const weg = Math.abs(LAGE[a][0] - LAGE[b][0]) + Math.abs(LAGE[a][1] - LAGE[b][1]);
  return Math.min(4, Math.max(1, Math.round(weg / 130)));
}

/** Stellplätze eines neuen Stumpfgleises und so weit, wie es sich verlängern lässt. @param {string} ort */
export const grundPlaetze = (ort) => (ort === "rangier" ? 3 : 2);
/** @param {string} ort */
export const maxPlaetze = (ort) => (ort === "rangier" ? 5 : 4);
/** Stellplätze eines Stumpfgleises. @param {Spiel} z @param {string} ort @param {number} [gleis] */
export const plaetze = (z, ort, gleis = 0) =>
  Math.min(maxPlaetze(ort), grundPlaetze(ort) + z.stufe + (z.mehr?.[`${ort}:${gleis}`] ?? 0));
/** Ortsmaß am Prellbock. @param {Spiel} z @param {string} ort @param {number} [gleis] */
export const prellbock = (z, ort, gleis = 0) => -(masse(ort).vorlauf + plaetze(z, ort, gleis) * WAGEN_LAENGE);
