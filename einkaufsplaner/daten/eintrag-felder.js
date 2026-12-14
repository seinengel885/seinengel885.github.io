/* Übersetzung zwischen Feldern der Oberfläche (Einkaufsliste) und Spalten von `ek_eintraege`. */

/** Feldnamen der Oberfläche → Spalten von `ek_eintraege`. */
const FELDER = /** @type {const} */ ({
  id: "id",
  list: "liste",
  name: "name",
  qty: "menge",
  section: "kategorie",
  labels: "logos",
  checked: "abgehakt",
  order: "reihenfolge",
  rezept: "rezept_id",
  rezeptName: "rezept_name",
  pers: "personen",
  due: "faellig",
});
const LEER_IST_NULL = new Set([
  "rezept_id",
  "rezept_name",
  "personen",
  "faellig",
]);

/**
 * Zeile aus `ek_eintraege` in der Form der Oberfläche (leere Zusatzfelder fehlen).
 * @param {Zeile} z
 * @returns {Record<string, any>}
 */
export function alsItem(z) {
  /** @type {Record<string, any>} */
  const it = {};
  for (const [alt, neu] of Object.entries(FELDER))
    if (z[neu] != null) it[alt] = z[neu];
  return it;
}

/**
 * Felder der Oberfläche (ganz oder teilweise) als Spalten von `ek_eintraege`.
 * @param {Record<string, any>} teil
 * @returns {Record<string, any>}
 */
export function alsFelder(teil) {
  /** @type {Record<string, any>} */
  const w = {};
  for (const [alt, wert] of Object.entries(teil)) {
    const neu = /** @type {Record<string,string>} */ (FELDER)[alt];
    if (neu)
      w[neu] =
        LEER_IST_NULL.has(neu) && (wert === "" || wert == null) ? null : wert;
  }
  return w;
}
