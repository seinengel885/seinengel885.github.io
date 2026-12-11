/**
 * Reine Dreiwege-Logik für Offline-Änderungen (Basis, lokal, Server). Kein Netz, kein DOM.
 * @typedef {{ id: string, geaendert_am: string, [feld: string]: any }} Zeile
 * @typedef {{ sicher?: Record<string, any>, harmlos?: string[] }} Regeln
 * @typedef {{ art: "anlegen"|"aendern"|"loeschen", id: string, werte?: object, basis?: Zeile|null, zeit: string }} Auftrag
 */

/** Verwaltungsfelder: nie Teil eines Inhaltsvergleichs. */
const META = ["id", "erstellt_am", "geaendert_am", "geaendert_von"];

/** Zeile ohne Versionsstempel, damit ein neu angelegter Eintrag keinen alten Stand erbt. */
const ohneStempel = (/** @type {Zeile} */ z) => {
  const { geaendert_am: _am, geaendert_von: _von, ...rest } = z;
  return rest;
};

/** Flache Felder, Arrays als Ganzes: gleich, wenn die JSON-Darstellung gleich ist. */
const gleich = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);

/** Gleichgerichtet: harmloses Feld oder Haken-Feld, das nicht auf den sicheren Wert geht. */
const gleichgerichtet = (/** @type {string} */ feld, /** @type {any} */ wert, /** @type {Regeln} */ regeln) =>
  (regeln.harmlos ?? []).includes(feld) || (feld in (regeln.sicher ?? {}) && !gleich(wert, regeln.sicher?.[feld]));

/**
 * Führt lokale Änderungen mit dem Serverstand zusammen.
 * Haken-Felder: der sichere Wert gewinnt; übrige Felder: die letzte Änderung gewinnt.
 * @param {Zeile} basis Stand, auf dem die lokale Änderung beruht
 * @param {object} lokal nur die lokal geänderten Felder
 * @param {Zeile|null} server aktueller Serverstand, `null` = dort gelöscht
 * @param {Zeile[]} zwischen Zwischenstände (`alt` aus dem Verlauf) nach `basis.geaendert_am`
 * @param {string} zeitLokal Zeitpunkt der lokalen Änderung (ISO)
 * @param {Regeln} regeln
 * @returns {{ aktion: "schreiben", werte: object } | { aktion: "nichts" } | { aktion: "anlegen", werte: object }}
 */
export function zusammenfuehren(basis, lokal, server, zwischen, zeitLokal, regeln) {
  const felder = Object.entries(lokal).filter(([f]) => !META.includes(f));
  if (server === null) {
    const widerspruch = felder.some(([f, w]) => !gleichgerichtet(f, w, regeln));
    return widerspruch ? { aktion: "anlegen", werte: { ...ohneStempel(basis), ...lokal } } : { aktion: "nichts" };
  }
  /** @type {Record<string, any>} */
  const werte = {};
  for (const [feld, wert] of felder) {
    if (gleich(server[feld], wert)) continue;
    const serverAenderung = [server, ...zwischen].some((z) => !gleich(z[feld], basis[feld]));
    if (!serverAenderung) {
      werte[feld] = wert;
    } else if (feld in (regeln.sicher ?? {})) {
      const sicher = regeln.sicher?.[feld];
      if (!gleich(server[feld], sicher)) werte[feld] = sicher;
    } else if (Date.parse(zeitLokal) > Date.parse(server.geaendert_am)) {
      werte[feld] = wert;
    }
  }
  return Object.keys(werte).length ? { aktion: "schreiben", werte } : { aktion: "nichts" };
}

/**
 * Prüft, ob ein lokales Löschen gegen den Serverstand gilt: nur gegen unveränderte oder harmlose Änderungen.
 * @param {Zeile} basis
 * @param {Zeile|null} server `null` = dort schon gelöscht
 * @param {Regeln} regeln
 * @returns {{ aktion: "loeschen" } | { aktion: "behalten" } | { aktion: "nichts" }}
 */
export function loeschenGegen(basis, server, regeln) {
  if (server === null) return { aktion: "nichts" };
  const geaendert = Object.keys(server).filter((f) => !META.includes(f) && !gleich(server[f], basis[f]));
  return geaendert.every((f) => gleichgerichtet(f, server[f], regeln))
    ? { aktion: "loeschen" }
    : { aktion: "behalten" };
}

/**
 * Fasst zwei aufeinanderfolgende Aufträge derselben id zusammen; `null` = hebt sich auf.
 * @param {Auftrag} a
 * @param {Auftrag} b
 * @returns {Auftrag|null}
 */
function paar(a, b) {
  if (a.art === "anlegen") {
    if (b.art === "loeschen") return null;
    if (b.art === "aendern") return { ...a, werte: { ...a.werte, ...b.werte }, zeit: b.zeit };
  }
  if (a.art === "aendern") {
    if (b.art === "aendern") return { ...b, werte: { ...a.werte, ...b.werte }, basis: a.basis };
    if (b.art === "loeschen") return { ...b, basis: a.basis };
  }
  return b;
}

/**
 * Fasst Aufträge je id zusammen (Reihenfolge der ersten Nennung bleibt).
 * @param {Auftrag[]} auftraege
 * @returns {Auftrag[]}
 */
export function verdichten(auftraege) {
  /** @type {Map<string, Auftrag|null>} */
  const je = new Map();
  for (const x of auftraege) {
    const alt = je.get(x.id);
    je.set(x.id, alt ? paar(alt, x) : x);
  }
  return [...je.values()].filter((x) => x !== null);
}
