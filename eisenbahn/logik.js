/* Spielzustand, Fahren und Kuppeln (ohne DOM).
   Am Ort liegt die Lok im Maß `u` (Abstand zur Weiche, negativ im Stumpfgleis); Wagen i folgt bei u − i·Länge.
   Gekuppelt wird nur am Zugende: Der Zug schiebt ins Stumpfgleis, gibt ab oder holt und fährt zurück. */
import { fahreWeiter, neuesTempo, stelleEin } from "./fahren.js";
import { arbeite, neueNachfrage } from "./fracht.js";
import { gleiseAm, HALT, masse, ORTE, plaetze, prellbock, STRECKEN, SW, WAGEN_LAENGE } from "./welt.js";

export { offen } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./welt.js").Ware} Ware */

export const RANGIERTEMPO = 70;
/** Anfahren und Bremsen beim Rangieren, kräftiger als auf der Strecke: Die Wege sind kurz. */
const RANGIER_ANFAHREN = 70;
const RANGIER_BREMSEN = 90;
/** Fassung des Spielstands; ältere Stände setzt `speicher.js` um. */
export const STAND = 3;

/** Legt einen neuen Wagen an und gibt seine Id zurück. @param {Spiel} z @param {Ware} typ */
export function neuerWagen(z, typ) {
  const id = Math.max(0, ...Object.keys(z.wagen).map(Number)) + 1;
  z.wagen[id] = { id, typ, ladung: null };
  return id;
}

/** Zug, der am Rangierbahnhof steht. @param {number[]} wagen @returns {import("./welt.js").Zug} */
export const startzug = (wagen) => ({
  wagen,
  spur: ["N+"],
  w: SW + HALT,
  u: HALT,
  v: 0,
  ort: "rangier",
  fahrt: "stopp",
  pfeil: null,
  manoever: null,
});

/** @returns {Spiel} */
export function neuesSpiel() {
  /** @type {Spiel} */
  const z = {
    zug: startzug([]),
    wagen: {},
    gleise: {},
    warten: [
      { von: "stadt", nach: "dorf", ware: "P" },
      { von: "stadt", nach: "dorf", ware: "P" },
      { von: "dorf", nach: "stadt", ware: "K" },
      { von: "forst", nach: "saege", ware: "H" },
    ],
    // Jede Strecke beginnt zu eigener Zeit, damit nicht überall gleichzeitig Fracht erscheint.
    takt: STRECKEN.map((s) => s.takt * (0.3 + 0.7 * Math.random())),
    geliefert: {},
    zeit: 0,
    geld: 0,
    kraft: 3,
    tempo: 0,
    stand: STAND,
    // Der erste Rangiergleis-Platz fasst zwei Wagen, alle weiteren Gleise anfangs einen.
    mehr: { "rangier:0": 1 },
    ausbau: {},
    zeche: false,
  };
  for (const ort of ORTE) for (let i = 0; i < ort.gleise.length; i++) z.gleise[`${ort.id}:${i}`] = [];
  z.zug.wagen = [neuerWagen(z, "P"), neuerWagen(z, "K")];
  z.gleise["rangier:0"] = [neuerWagen(z, "H"), neuerWagen(z, "P")];
  stelleEin(z);
  return z;
}

/**
 * Beginnt ein Manöver.
 * @param {Spiel} z @param {"ab"|"an"} art @param {number} gleis @param {number} anzahl
 */
function rangiere(z, art, gleis, anzahl) {
  const ort = /** @type {string} */ (z.zug.ort);
  z.zug.u = masse(ort, gleiseAm(z, ort)[gleis].richtung).halt;
  z.zug.v = 0;
  z.zug.manoever = { art, gleis, anzahl, zurueck: false };
}

/** Darf jetzt am Ort rangiert werden? @param {Spiel} z */
const bereit = (z) => z.zug.ort !== null && !z.zug.manoever;

/** Steht der Zug so am Ort, dass dieses Gleis hinter ihm abzweigt? @param {Spiel} z @param {number} gleis */
export function richtungPasst(z, gleis) {
  const ort = ORTE.find((o) => o.id === z.zug.ort);
  return !!ort && z.zug.spur[z.zug.spur.length - 1] === `${ort.kante}${gleiseAm(z, ort.id)[gleis]?.richtung}`;
}

/** Nummern der Stumpfgleise am Ort, die hinter dem Zug abzweigen. @param {Spiel} z @returns {number[]} */
export function erreichbare(z) {
  const ort = z.zug.ort;
  if (!ort) return [];
  return gleiseAm(z, ort).flatMap((_, g) => (richtungPasst(z, g) ? [g] : []));
}

/**
 * Stellt die Wagen ab Zugposition `ab` (0 = direkt hinter der Lok) ins Stumpfgleis.
 * @param {Spiel} z @param {number} ab @param {number} gleis
 */
export function abkoppeln(z, ab, gleis) {
  const anzahl = z.zug.wagen.length - ab;
  if (!bereit(z) || !richtungPasst(z, gleis) || anzahl <= 0) return false;
  const ort = /** @type {string} */ (z.zug.ort);
  const liegen = z.gleise[`${ort}:${gleis}`];
  if (!liegen || liegen.length + anzahl > plaetze(z, ort, gleis)) return false;
  rangiere(z, "ab", gleis, anzahl);
  return true;
}

/**
 * Holt die `anzahl` Wagen an der Weichenseite des Gleises ans Zugende.
 * @param {Spiel} z @param {number} gleis @param {number} anzahl
 */
export function ankoppeln(z, gleis, anzahl) {
  if (!bereit(z) || !richtungPasst(z, gleis)) return false;
  const liegen = z.gleise[`${z.zug.ort}:${gleis}`];
  if (!liegen || anzahl <= 0 || anzahl > liegen.length || z.zug.wagen.length + anzahl > z.kraft) return false;
  rangiere(z, "an", gleis, anzahl);
  return true;
}

/** @param {Spiel} z @param {number} dt */
function schiebe(z, dt) {
  const { zug } = z;
  const m = /** @type {import("./welt.js").Manoever} */ (zug.manoever);
  const ort = /** @type {string} */ (zug.ort);
  const liegen = z.gleise[`${ort}:${m.gleis}`];
  // Vor bringt das Zugende genau an die Wagen im Gleis bzw. an den Prellbock.
  const { richtung } = gleiseAm(z, ort)[m.gleis];
  const { weiche, halt } = masse(ort, richtung);
  const ziel = m.zurueck ? halt : prellbock(z, ort, m.gleis) + (liegen.length + zug.wagen.length) * WAGEN_LAENGE;
  // Anfahren und Bremsen wie auf der Strecke, nur kräftiger: Am Ziel steht die Lok.
  const weg = Math.abs(ziel - zug.u);
  zug.v = neuesTempo(zug.v, RANGIERTEMPO, weg, dt, RANGIER_ANFAHREN, RANGIER_BREMSEN);
  zug.u = Math.abs(ziel - zug.u) <= zug.v * dt ? ziel : zug.u + Math.sign(ziel - zug.u) * zug.v * dt;
  zug.w = weiche + zug.u;
  if (zug.u !== ziel) return;
  zug.v = 0;
  if (m.zurueck) {
    zug.manoever = null;
    return;
  }
  // Ein Wagen nach dem anderen vom Zugende bzw. vom Gleisende: die Reihenfolge ergibt sich von selbst.
  for (let i = 0; i < m.anzahl; i++) {
    if (m.art === "ab") liegen.push(/** @type {number} */ (zug.wagen.pop()));
    else zug.wagen.push(/** @type {number} */ (liegen.pop()));
  }
  m.zurueck = true;
}

/** @param {Spiel} z @param {number} dt Sekunden */
export function tick(z, dt) {
  // Nur während der Fahrt läuft die Zeit und wächst die Nachfrage; im Bahnhof gilt das Spiel als angehalten, Be- und
  // Entladen und Rangieren laufen weiter.
  if (!z.zug.ort) {
    z.zeit += dt;
    neueNachfrage(z, dt);
  }
  if (z.zug.manoever) schiebe(z, dt);
  else fahreWeiter(z, dt);
  for (const ort of ORTE) {
    for (let i = 0; i < gleiseAm(z, ort.id).length; i++) {
      for (const id of z.gleise[`${ort.id}:${i}`]) arbeite(z, z.wagen[id], ort.id, dt);
    }
  }
  const { ort, manoever, wagen } = z.zug;
  if (ort && !manoever) for (const id of wagen) arbeite(z, z.wagen[id], ort, dt);
}
