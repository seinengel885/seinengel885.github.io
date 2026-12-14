/* Wochenplan (ek_tage) und Erfahrungen (ek_erfahrungen). Die Oberfläche behält ihre Feldnamen (date, dish, …);
   die Abbildung auf die Spalten steht nur hier. */

/** @typedef {import("../../shared/js/tabelle.js").Zeile} Zeile */
/** @typedef {import("../../shared/js/tabelle.js").Tabelle} Tabelle */
/** @typedef {{ tabelle: (name: string, opt?: { regeln?: import("../../shared/js/abgleich.js").Regeln }) => Tabelle }} Quelle */

/** Feld der Oberfläche → [Spalte, Standardwert wenn leer]. */
const TAG = /** @type {const} */ ({
  date: ["datum", null],
  dish: ["gericht", ""],
  note: ["notiz", ""],
  recipe: ["rezept_id", null],
  tags: ["tags", []],
  joker: ["joker", false],
  order: ["reihenfolge", 0],
  rating: ["bewertung", null],
  comment: ["kommentar", ""],
  info: ["info", null],
});

const leer = (/** @type {any} */ v) => v == null || v === "";
const gleich = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Zeile aus `ek_tage` in der Form der Oberfläche (leere Felder fehlen).
 * @param {Zeile} z
 * @returns {Record<string, any>}
 */
export function tagAusZeile(z) {
  /** @type {Record<string, any>} */
  const d = { id: z.id };
  for (const [alt, [neu]] of Object.entries(TAG)) if (!leer(z[neu])) d[alt] = z[neu];
  return d;
}

/**
 * Ganzer Tag als Spalten von `ek_tage`: Fehlendes wird Standardwert (setzen ersetzt den Tag).
 * @param {Record<string, any>} d
 * @returns {Record<string, any>}
 */
export function tagInZeile(d) {
  return Object.fromEntries(
    Object.entries(TAG).map(([alt, [neu, standard]]) => [neu, leer(d[alt]) ? structuredClone(standard) : d[alt]]),
  );
}

/**
 * Zeile aus `ek_erfahrungen` in der Form der Oberfläche.
 * @param {Zeile} z
 */
export function erfahrungAusZeile(z) {
  return {
    id: z.id,
    kategorie: z.kategorie,
    titel: z.titel,
    text: z.text,
    bew: z.bewertung,
    woche: z.woche,
    order: z.reihenfolge,
    catOrder: z.kat_reihenfolge,
  };
}

/**
 * Öffnet Wochenplan und Erfahrungen.
 * @param {Quelle} quelle
 */
export function ladePlan(quelle) {
  const tage = quelle.tabelle("ek_tage", { regeln: { harmlos: ["reihenfolge"] } });
  const erfahrungen = quelle.tabelle("ek_erfahrungen", { regeln: { harmlos: ["reihenfolge", "kat_reihenfolge"] } });
  /** @type {Zeile[] | null} */
  let tagZeilen = null;
  const aktuell = async () => tagZeilen ?? (tagZeilen = await tage.liste());

  return {
    /**
     * Meldet beide Listen, sobald beide einmal geliefert haben, danach bei jeder Änderung.
     * @param {(s: { tage: Zeile[], erfahrungen: Zeile[] }) => void} cb
     * @returns {() => void}
     */
    abo(cb) {
      /** @type {{ tage?: Zeile[], erfahrungen?: Zeile[] }} */
      const s = {};
      const melde = () => s.tage && s.erfahrungen && cb({ tage: s.tage, erfahrungen: s.erfahrungen });
      const a = tage.abo((z) => {
        s.tage = tagZeilen = z;
        melde();
      });
      const b = erfahrungen.abo((z) => {
        s.erfahrungen = z;
        melde();
      });
      return () => {
        a();
        b();
      };
    },
    tag: {
      /**
       * Setzt den ganzen Tag (Felder der Oberfläche); geschrieben werden nur geänderte Spalten, neue Tage angelegt.
       * @param {string} id
       * @param {Record<string, any>} werte
       */
      async setzen(id, werte) {
        const soll = tagInZeile(werte);
        const liste = await aktuell();
        const ist = liste.find((z) => z.id === id);
        const w = ist ? Object.fromEntries(Object.entries(soll).filter(([k, v]) => !gleich(ist[k] ?? null, v))) : soll;
        if (ist && !Object.keys(w).length) return ist;
        const neu = await (ist ? tage.aendern(id, w) : tage.anlegen({ id, ...soll }));
        // Sofort merken: ein zweites setzen vor dem nächsten Stand legt sonst dieselbe id noch einmal an.
        tagZeilen = [...liste.filter((z) => z.id !== id), neu];
        return neu;
      },
      async loeschen(/** @type {string} */ id) {
        tagZeilen = (await aktuell()).filter((z) => z.id !== id);
        return tage.loeschen(id);
      },
    },
    erfahrung: {
      anlegen: (/** @type {object} */ w) => erfahrungen.anlegen(w),
      aendern: (/** @type {string} */ id, /** @type {object} */ w) => erfahrungen.aendern(id, w),
      loeschen: (/** @type {string} */ id) => erfahrungen.loeschen(id),
    },
  };
}
