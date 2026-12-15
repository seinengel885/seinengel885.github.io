/* Spielstand im Browser des Geräts. */
import { stelleEin } from "./fahren.js";
import { lager } from "./fracht.js";
import { neuesSpiel, STAND, startzug } from "./logik.js";
import { GRUND_PLAETZE, ORTE, STRECKEN, WAREN } from "./welt.js";

const SCHLUESSEL = "kleinbahn-v1";

/** Ohne nutzbaren Speicher (gesperrt, privates Fenster) läuft das Spiel ohne Merken. @returns {import("./welt.js").Spiel} */
export function ladeSpiel() {
  try {
    const text = localStorage.getItem(SCHLUESSEL);
    if (text) return uebernehme(JSON.parse(text));
  } catch (fehler) {
    console.warn("Spielstand nicht lesbar:", fehler);
  }
  return neuesSpiel();
}

/** Stellplätze, die ein Stumpfgleis vor Fassung 2 von Anfang an hatte. @param {string} ort */
const frueherGrund = (ort) => (ort === "rangier" ? 3 : 2);

/**
 * Fassung 2: neue Stumpfgleise fassen einen Wagen, Ausbau der Orte wird gekauft, nach Westen hält die Zeche ohne
 * Abstellgleis, die Nachfrage hat Obergrenzen. Bestehende Gleise behalten ihre Plätze, Orte ihre Größe.
 * @param {any} z
 */
function auf2(z) {
  z.mehr ??= {};
  for (const key of Object.keys(z.gleise)) {
    z.mehr[key] = (z.mehr[key] ?? 0) + frueherGrund(key.split(":")[0]) + (z.stufe ?? 0) - GRUND_PLAETZE;
  }
  delete z.stufe;
  z.ausbau = Object.fromEntries(ORTE.map((o) => [o.id, Math.min(3, Math.floor((z.geliefert?.[o.id] ?? 0) / 8))]));
  loeseZecheWestGleise(z);
  /** @type {Map<string, number>} */
  const gezaehlt = new Map();
  z.warten = z.warten.filter((/** @type {import("./welt.js").Fracht} */ f) => {
    const s = STRECKEN.find((x) => x.von === f.von && x.nach === f.nach && x.ware === f.ware);
    const name = `${f.von}${f.nach}${f.ware}`;
    gezaehlt.set(name, (gezaehlt.get(name) ?? 0) + 1);
    return !s || (gezaehlt.get(name) ?? 0) <= lager(z, s);
  });
  z.stand = STAND;
}

/** Gleise der Zeche für die Fahrt nach Westen gibt es nicht mehr: Ihre Wagen stehen wieder am Rangierbahnhof. @param {any} z */
function loeseZecheWestGleise(z) {
  const alt = /** @type {string[]|undefined} */ (z.gebaut?.zeche);
  if (!alt?.includes("-")) return;
  const erste = ORTE.find((o) => o.id === "zeche")?.gleise.length ?? 0;
  const behalten = alt.filter((r) => r !== "-");
  const gleise = alt.map((_, i) => z.gleise[`zeche:${erste + i}`] ?? []);
  const mehr = alt.map((_, i) => z.mehr[`zeche:${erste + i}`]);
  for (let i = 0; i < alt.length; i++) {
    delete z.gleise[`zeche:${erste + i}`];
    delete z.mehr[`zeche:${erste + i}`];
  }
  let n = 0;
  alt.forEach((r, i) => {
    if (r === "-") {
      z.gleise["rangier:0"].push(...gleise[i]);
      return;
    }
    z.gleise[`zeche:${erste + n}`] = gleise[i];
    if (mehr[i] !== undefined) z.mehr[`zeche:${erste + n}`] = mehr[i];
    n++;
  });
  z.gebaut.zeche = behalten;
}

/**
 * Bringt einen Stand früherer Fassungen (Wagen mit `arbeit`, weniger Strecken, Ringgleis) auf die heutige Form.
 * @param {any} z @returns {import("./welt.js").Spiel}
 */
export function uebernehme(z) {
  while (z.takt.length < STRECKEN.length) z.takt.push(STRECKEN[z.takt.length].takt);
  for (const w of Object.values(z.wagen)) {
    const a = /** @type {any} */ (w).arbeit;
    const ladung = /** @type {any} */ (w).ladung;
    if (ladung) ladung.anteil ??= 1;
    else if (a?.fracht) {
      const dauer = WAREN[/** @type {import("./welt.js").Ware} */ (a.fracht.ware)].dauer;
      /** @type {any} */ (w).ladung = { ...a.fracht, seit: z.zeit, anteil: 1 - a.rest / dauer };
    }
    delete (/** @type {any} */ (w).arbeit);
  }
  z.zug.v ??= 0;
  // Ringgleis: Positionen gibt es nicht mehr. Die Wagen bleiben in Zug und Gleisen, der Zug startet neu.
  if (!z.zug.spur) {
    z.zug = startzug(z.zug.wagen);
    stelleEin(z);
  }
  if ((z.stand ?? 1) < STAND) auf2(z);
  return z;
}

/** @param {import("./welt.js").Spiel} z */
export function speichere(z) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(z));
  } catch {
    // Speicher gesperrt oder voll: weiterspielen ohne Merken.
  }
}
