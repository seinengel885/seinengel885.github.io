/* Datenquelle des Einkaufsplaners: Supabase (lokal zuerst) oder Demo mit erfundenen Beispieldaten. */
import { oeffneQuelle } from "../../shared/js/quelle.js";

const Z = "2026-01-01T00:00:00Z";
let nr = 0;
/** @param {object} w */
const zeile = (w) => ({ id: `demo-${++nr}`, erstellt_am: Z, geaendert_am: Z, ...w });
/** @param {string} name @param {string} kategorie @param {object} [w] */
const eintrag = (name, kategorie, w = {}) =>
  zeile({ liste: "Einkaufsliste", name, kategorie, menge: "", logos: [], abgehakt: false, reihenfolge: nr * 1000, ...w });

/** Datum `n` Tage ab heute (JJJJ-MM-TT, Ortszeit). */
const tag = (/** @type {number} */ n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const TAG_LEER = { gericht: "", notiz: "", rezept_id: null, tags: [], joker: false, reihenfolge: 0, bewertung: null, kommentar: "", info: null };

/** Erfundene Startdaten je Tabelle (nur Demo und Vorschau). */
export const DEMO_DATEN = {
  ek_eintraege: [
    eintrag("Paprika", "Gemüse & Obst", { menge: "3" }),
    eintrag("Zwiebeln", "Gemüse & Obst", { menge: "1 Netz" }),
    eintrag("Naturjoghurt", "Kühlregal", { logos: ["bio"] }),
    eintrag("Eier", "Kühlregal", { menge: "10", abgehakt: true }),
    eintrag("Kichererbsen", "Vorrat", { menge: "2 Dosen" }),
    eintrag("Zahnpasta", "Drogerie", { logos: ["angebot"] }),
  ],
  ek_vorschlaege: [zeile({ kategorie: "Vorrat", name: "Reis", logos: [], reihenfolge: 0 })],
  ek_zuordnungen: [
    zeile({ kategorie: "Gemüse & Obst", wort: "paprika", fest: false, logos: [] }),
    zeile({ kategorie: "Kühlregal", wort: "joghurt", fest: false, logos: [] }),
    zeile({ kategorie: "Vorrat", wort: "dose", fest: true, logos: [] }),
  ],
  ek_vorrat: [zeile({ wort: "Salz" })],
  ek_tage: [
    zeile({ ...TAG_LEER, datum: tag(-2), gericht: "Brot und Salat", bewertung: "gut" }),
    zeile({ ...TAG_LEER, datum: tag(0), gericht: "Gemüsepfanne", info: "Besuch" }),
    zeile({ ...TAG_LEER, datum: tag(1), gericht: "Linsensuppe", notiz: "Wer kocht?" }),
    zeile({ ...TAG_LEER, datum: "2099-12-31", gericht: "Nudeln mit Tomatensoße", joker: true, reihenfolge: 1000 }),
  ],
  ek_rezepte: [
    {
      ...zeile({}),
      id: "demo-rezept-1",
      slug: "gemuesepfanne",
      name: "Gemüsepfanne",
      kurz: "Erfundenes Beispielrezept.",
      art: "vegetarisch",
      gang: null,
      kcal: 450,
      minuten: 25,
      portionen: 2,
      quelle: null,
      merkmale: [],
      beilage_hinweis: null,
      phasen: [{ titel: "Kochen", schritte: [{ text: "Gemüse schneiden und **10 Minuten** braten." }] }],
      tipps: [],
      beilagen: [],
      originale: [],
    },
  ],
  ek_zutaten: [
    zeile({ rezept_id: "demo-rezept-1", pos: 0, menge: "2", text: "Paprika", g: 300, naehrwert_id: null, optional: false }),
    zeile({ rezept_id: "demo-rezept-1", pos: 1, menge: "1", text: "Zwiebel", g: 80, naehrwert_id: null, optional: false }),
  ],
  ek_erfahrungen: [
    zeile({ kategorie: "Planung", titel: "Beispiel: Einmal pro Woche etwas Schnelles", text: "Erfundener Eintrag.", bewertung: null, woche: 1, reihenfolge: 1, kat_reihenfolge: 1 }),
  ],
  ek_einheiten: ["g", "kg", "ml", "l", "Dose", "Dosen", "Netz", "Pck"].map((wort) => zeile({ wort })),
};

/**
 * Öffnet die Quelle des Einkaufsplaners (lokaler Speicher `haus-ek_`).
 * @returns {ReturnType<typeof oeffneQuelle>}
 */
export const oeffneEinkaufsplaner = () => oeffneQuelle(DEMO_DATEN, { praefix: "ek_" });
