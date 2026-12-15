/* Feste Werte der Welt und die gemeinsamen Typen. Längen in Gleiseinheiten; ein Fahrzeug ist WAGEN_LAENGE lang.
   Jeder Ort liegt an einer Kante des Netzes; seine Stumpfgleise zweigen je in eine feste Fahrtrichtung ab. */
import { laenge } from "./netz.js";

/** @typedef {"P"|"K"|"H"|"C"} Ware Personen, Korn, Holz, Kohle; zugleich der Wagentyp */
/** @typedef {{ von: string, nach: string, ware: Ware }} Fracht */
/**
 * Ladestand `anteil` von 0 bis 1. `menge` und `wert` stehen ab Beginn des Entladens fest.
 * @typedef {Fracht & { seit: number, anteil: number, menge?: number, wert?: number }} Ladung
 */
/** @typedef {{ id: number, typ: Ware, ladung: Ladung|null }} Wagen */
/** @typedef {{ art: "ab"|"an", gleis: number, anzahl: number, zurueck: boolean }} Manoever */
/**
 * `spur` sind die befahrenen Stücke, `w` der Weg der Lok im letzten; `u` ist ihr Abstand zur Weiche beim Rangieren,
 * `v` ihre Geschwindigkeit.
 * @typedef {{ wagen: number[], spur: string[], w: number, u: number, v: number, ort: string|null, fahrt: "voll"|"stopp",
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
 * @property {Record<string, number>} [mehr] zugekaufte Stellplätze je `ort:nr`
 * @property {Record<string, number>} [ausbau] Ausbaustufen der Orte (0 bis 3)
 * @property {number} [stand] Fassung des Spielstands (für den Umzug alter Stände)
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
    // Nach Westen hält der Zug am selben Bahnsteig, hat aber kein Abstellgleis: Die Kante ist zu kurz für zwei Fächer.
    faecher: { "+": { weiche: 50, seite: -1, form: 24 }, "-": { weiche: 1, seite: 1, form: 24 } },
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

/**
 * Strecken mit Abstand der Nachfrage in Sekunden und der Zahl Ladungen, die höchstens warten. Orte mit `klein`
 * schicken immer nur eine Ladung, größere wachsen mit dem Ausbau. Neue Strecken kommen ans Ende: `Spiel.takt` zählt
 * nach der Reihenfolge.
 */
export const STRECKEN = /** @type {(Fracht & { takt: number, max: number, klein?: boolean })[]} */ ([
  { von: "stadt", nach: "dorf", ware: "P", takt: 80, max: 2 },
  { von: "dorf", nach: "stadt", ware: "P", takt: 88, max: 2 },
  { von: "saege", nach: "stadt", ware: "P", takt: 180, max: 1, klein: true },
  { von: "dorf", nach: "stadt", ware: "K", takt: 120, max: 2 },
  { von: "forst", nach: "saege", ware: "H", takt: 130, max: 2 },
  { von: "zeche", nach: "saege", ware: "C", takt: 180, max: 2 },
  { von: "zeche", nach: "stadt", ware: "C", takt: 220, max: 2 },
  { von: "stadt", nach: "saege", ware: "P", takt: 180, max: 1, klein: true },
  { von: "stadt", nach: "zeche", ware: "P", takt: 200, max: 1, klein: true },
  { von: "zeche", nach: "stadt", ware: "P", takt: 200, max: 1, klein: true },
]);

/** Sekunden ab dem Beladen, in denen es den Eilzuschlag gibt. */
export const EILZEIT = 90;
export const MAX_KRAFT = 6;

/** @param {string} ort */
export const ortNummer = (ort) => ORTE.findIndex((o) => o.id === ort);

/** Länge des längsten Zuges hinter der Lok. */
const ZUGLAENGE = MAX_KRAFT * WAGEN_LAENGE;

/**
 * Abstand der haltenden Lok zur Weiche je Ort und Richtung. In Richtung `+` genügt HALT. In Richtung `-` steht die
 * Lok dort, wo der Zug der Gegenrichtung beginnt, damit beide Züge am selben Bahnsteig stehen: Er reicht von einem
 * Ende, an dem das Signal der einen Richtung steht, bis zum anderen.
 * @type {Record<string, Record<"+"|"-", number>>}
 */
const HALTE = Object.fromEntries(
  ORTE.map((o) => {
    const plus = o.faecher["+"].weiche + HALT;
    const minus = laenge(`${o.kante}+`) - (plus - ZUGLAENGE);
    return [o.id, { "+": HALT, "-": Math.max(HALT, minus - o.faecher["-"].weiche) }];
  }),
);

/**
 * Maße am Ort in Fahrtrichtung `richtung`: Weiche, Halt der Lok dahinter und Weg bis zum ersten Stellplatz.
 * @param {string} ort @param {"+"|"-"} [richtung]
 */
export const masse = (ort, richtung) => {
  const o = ORTE[ortNummer(ort)];
  const r = richtung ?? o.gleise[0];
  return { weiche: o.faecher[r].weiche, halt: HALTE[ort][r], vorlauf: UEBERGANG };
};
/**
 * Wo die Lok in Fahrtrichtung `richtung` am Ort hält (Weg im Kantenkern): hinter der Weiche dieser Richtung, am Ende
 * des Bahnsteigs.
 * @param {Ort} ort @param {"+"|"-"} richtung
 */
export const haltAm = (ort, richtung) => ort.faecher[richtung].weiche + HALTE[ort.id][richtung];

/**
 * Bahnsteig eines Orts im Kantenkern in Richtung `+`: von der Stelle, an der die Lok des Gegenzugs hält, bis zur Lok
 * des Zuges in Richtung `+`, je ein Stück darüber hinaus.
 * @param {Ort} ort @returns {{ von: number, bis: number }}
 */
export function bahnsteig(ort) {
  const nach = haltAm(ort, "+");
  const gegen = laenge(`${ort.kante}+`) - haltAm(ort, "-");
  return { von: Math.min(gegen, nach - ZUGLAENGE) - 12, bis: nach + 10 };
}

/** So viele Stumpfgleise passen je Fahrtrichtung an den Ort. @param {string} ort @param {"+"|"-"} richtung */
export const maxJeRichtung = (ort, richtung) => (ort === "zeche" && richtung === "-" ? 0 : ort === "rangier" ? 3 : 2);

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

/** Ein neues Stumpfgleis fasst einen Wagen; verlängern lässt es sich bis `maxPlaetze`. */
export const GRUND_PLAETZE = 1;
/** @param {string} ort */
export const maxPlaetze = (ort) => (ort === "rangier" ? 5 : 4);
/** Stellplätze eines Stumpfgleises. @param {Spiel} z @param {string} ort @param {number} [gleis] */
export const plaetze = (z, ort, gleis = 0) =>
  Math.min(maxPlaetze(ort), GRUND_PLAETZE + (z.mehr?.[`${ort}:${gleis}`] ?? 0));
/** Ortsmaß am Prellbock. @param {Spiel} z @param {string} ort @param {number} [gleis] */
export const prellbock = (z, ort, gleis = 0) => -(masse(ort).vorlauf + plaetze(z, ort, gleis) * WAGEN_LAENGE);
