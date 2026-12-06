/**
 * @typedef {{id: string, empfaenger: string, titel: string, text: string, ziel_url: string}} Mitteilung
 * @typedef {{id: string, endpoint: string, p256dh: string, auth_schluessel: string}} Abo
 * @typedef {object} Abhaengigkeiten
 * @property {() => Promise<Mitteilung[]>} holeFaellige
 * @property {(empfaenger: string) => Promise<Abo[]>} holeAbos
 * @property {(abo: Abo, nutzlast: string) => Promise<{status: number}>} sende
 * @property {(id: string, fehler: string | null) => Promise<void>} markiere
 * @property {(id: string) => Promise<void>} loescheAbo
 */

const ABGELAUFEN = [404, 410];

/**
 * Sendet eine Mitteilung an alle Abos des Empfängers.
 * @param {Abhaengigkeiten} d
 * @param {Mitteilung} m
 * @returns {Promise<string | null>} Fehlertext oder null
 */
async function sendeMitteilung(d, m) {
  const abos = await d.holeAbos(m.empfaenger);
  if (abos.length === 0) return "kein Abo";
  const nutzlast = JSON.stringify({ titel: m.titel, text: m.text, url: m.ziel_url });
  let gueltig = 0;
  let letzterStatus = 0;
  /** @type {unknown} */
  let letzterFehler = null;
  for (const abo of abos) {
    try {
      const { status } = await d.sende(abo, nutzlast);
      letzterStatus = status;
      if (ABGELAUFEN.includes(status)) await d.loescheAbo(abo.id);
      else if (status >= 200 && status < 300) gueltig++;
    } catch (e) {
      letzterFehler = e;
    }
  }
  if (gueltig > 0) return null;
  if (letzterFehler) throw letzterFehler;
  return `kein gültiges Abo (Status ${letzterStatus})`;
}

/**
 * Verarbeitet alle fälligen Mitteilungen; ein Fehler bricht die übrigen nicht ab.
 * @param {Abhaengigkeiten} d
 * @returns {Promise<{gesendet: number, fehler: number}>}
 */
export async function verarbeite(d) {
  let gesendet = 0;
  let fehler = 0;
  for (const m of await d.holeFaellige()) {
    let meldung;
    try {
      meldung = await sendeMitteilung(d, m);
    } catch (e) {
      meldung = e instanceof Error ? e.message : String(e);
    }
    try {
      await d.markiere(m.id, meldung);
    } catch (e) {
      console.error("Markieren fehlgeschlagen", m.id, e);
    }
    if (meldung === null) gesendet++;
    else fehler++;
  }
  return { gesendet, fehler };
}
