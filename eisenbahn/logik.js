/* Spielzustand, Fahren und Kuppeln (ohne DOM).
   Am Ort liegt die Lok im Maß `u` (Abstand zur Weiche, negativ im Stumpfgleis); Wagen i folgt bei u − i·Länge.
   Gekuppelt wird nur am Zugende: Der Zug schiebt ins Stumpfgleis, gibt ab oder holt und fährt zurück. */
import { arbeite, brichAb, neueNachfrage } from "./fracht.js";
import { HALT, haltepunkt, ORTE, plaetze, prellbock, RING, STRECKEN, WAGEN_LAENGE, weiche } from "./welt.js";

/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./welt.js").Ware} Ware */

export const RANGIERTEMPO = 70;
const FAHRTEMPO = 55;

/** Legt einen neuen Wagen an und gibt seine Id zurück. @param {Spiel} z @param {Ware} typ */
export function neuerWagen(z, typ) {
  const id = Math.max(0, ...Object.keys(z.wagen).map(Number)) + 1;
  z.wagen[id] = { id, typ, ladung: null, arbeit: null };
  return id;
}

/** @returns {Spiel} */
export function neuesSpiel() {
  /** @type {Spiel} */
  const z = {
    zug: { wagen: [], s: haltepunkt("rangier"), u: HALT, ort: "rangier", ziel: null, manoever: null },
    wagen: {},
    gleise: {},
    warten: [
      { von: "stadt", nach: "dorf", ware: "P" },
      { von: "stadt", nach: "dorf", ware: "P" },
      { von: "dorf", nach: "stadt", ware: "K" },
      { von: "forst", nach: "saege", ware: "H" },
    ],
    takt: STRECKEN.map((s) => s.takt),
    geliefert: {},
    zeit: 0,
    geld: 0,
    kraft: 3,
    tempo: 0,
    stufe: 0,
    zeche: false,
  };
  for (const ort of ORTE) for (let i = 0; i < ort.gleise; i++) z.gleise[`${ort.id}:${i}`] = [];
  z.zug.wagen = [neuerWagen(z, "P"), neuerWagen(z, "K")];
  z.gleise["rangier:0"] = [neuerWagen(z, "H"), neuerWagen(z, "P")];
  return z;
}

/** Ist der Ort befahrbar? @param {Spiel} z @param {string} ort */
export const offen = (z, ort) => ort !== "zeche" || z.zeche;

/** @param {Spiel} z @param {string} ziel */
export function fahre(z, ziel) {
  if (!offen(z, ziel) || (ziel === z.zug.ort && !z.zug.manoever)) return;
  z.zug.ziel = ziel;
}

/**
 * Beginnt ein Manöver.
 * @param {Spiel} z @param {"ab"|"an"} art @param {number} gleis @param {number} anzahl
 */
function rangiere(z, art, gleis, anzahl) {
  for (const id of z.zug.wagen) brichAb(z, z.wagen[id]);
  z.zug.manoever = { art, gleis, anzahl, zurueck: false };
  z.zug.ziel = null;
}

/** Darf jetzt am Ort rangiert werden? @param {Spiel} z */
const bereit = (z) => z.zug.ort !== null && !z.zug.manoever;

/**
 * Stellt die Wagen ab Zugposition `ab` (0 = direkt hinter der Lok) ins Stumpfgleis.
 * @param {Spiel} z @param {number} ab @param {number} gleis
 */
export function abkoppeln(z, ab, gleis) {
  const anzahl = z.zug.wagen.length - ab;
  if (!bereit(z) || anzahl <= 0) return false;
  const ort = /** @type {string} */ (z.zug.ort);
  const liegen = z.gleise[`${ort}:${gleis}`];
  if (!liegen || liegen.length + anzahl > plaetze(z, ort)) return false;
  rangiere(z, "ab", gleis, anzahl);
  return true;
}

/**
 * Holt die `anzahl` Wagen an der Weichenseite des Gleises ans Zugende.
 * @param {Spiel} z @param {number} gleis @param {number} anzahl
 */
export function ankoppeln(z, gleis, anzahl) {
  if (!bereit(z)) return false;
  const liegen = z.gleise[`${z.zug.ort}:${gleis}`];
  if (!liegen || anzahl <= 0 || anzahl > liegen.length || z.zug.wagen.length + anzahl > z.kraft) return false;
  rangiere(z, "an", gleis, anzahl);
  return true;
}

/** @param {number} von @param {number} nach @param {number} schritt */
const naeher = (von, nach, schritt) => (Math.abs(nach - von) <= schritt ? nach : von + Math.sign(nach - von) * schritt);

/** @param {Spiel} z @param {number} dt */
function schiebe(z, dt) {
  const { zug } = z;
  const m = /** @type {import("./welt.js").Manoever} */ (zug.manoever);
  const ort = /** @type {string} */ (zug.ort);
  const liegen = z.gleise[`${ort}:${m.gleis}`];
  // Vor bringt das Zugende genau an die Wagen im Gleis bzw. an den Prellbock.
  const ziel = m.zurueck ? HALT : prellbock(z, ort) + (liegen.length + zug.wagen.length) * WAGEN_LAENGE;
  zug.u = naeher(zug.u, ziel, RANGIERTEMPO * dt);
  zug.s = weiche(ort) + zug.u;
  if (zug.u !== ziel) return;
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

/** @param {Spiel} z @param {number} dt */
function fahreWeiter(z, dt) {
  const { zug } = z;
  if (!zug.ziel) return;
  if (zug.ort) for (const id of zug.wagen) brichAb(z, z.wagen[id]);
  zug.ort = null;
  // Kürzerer Weg auf dem Ring: positiv zieht die Lok, negativ schiebt sie.
  const rest = ((((haltepunkt(zug.ziel) - zug.s) % RING) + RING * 1.5) % RING) - RING / 2;
  const schritt = FAHRTEMPO * (1 + 0.25 * z.tempo) * dt;
  if (Math.abs(rest) > schritt) {
    zug.s = (zug.s + Math.sign(rest) * schritt + RING) % RING;
    return;
  }
  zug.ort = zug.ziel;
  zug.ziel = null;
  zug.s = haltepunkt(zug.ort);
  zug.u = HALT;
}

/** @param {Spiel} z @param {number} dt Sekunden */
export function tick(z, dt) {
  z.zeit += dt;
  neueNachfrage(z, dt);
  if (z.zug.manoever) schiebe(z, dt);
  else fahreWeiter(z, dt);
  for (const ort of ORTE) {
    for (let i = 0; i < ort.gleise; i++) {
      for (const id of z.gleise[`${ort.id}:${i}`]) arbeite(z, z.wagen[id], ort.id, dt);
    }
  }
  const { ort, manoever, wagen } = z.zug;
  if (ort && !manoever) for (const id of wagen) arbeite(z, z.wagen[id], ort, dt);
}
