/* Datenquelle des Einkaufsplaners: Supabase (lokal zuerst) oder Demo mit erfundenen Beispieldaten. */
import { oeffneQuelle } from "../../shared/js/quelle.js";

const Z = "2026-01-01T00:00:00Z";
let nr = 0;
/** @param {object} w */
const zeile = (w) => ({ id: `demo-${++nr}`, erstellt_am: Z, geaendert_am: Z, ...w });
/** @param {string} name @param {string} kategorie @param {object} [w] */
const eintrag = (name, kategorie, w = {}) =>
  zeile({ liste: "Einkaufsliste", name, kategorie, menge: "", logos: [], abgehakt: false, reihenfolge: nr * 1000, ...w });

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
  ek_einheiten: ["g", "kg", "ml", "l", "Dose", "Dosen", "Netz", "Pck"].map((wort) => zeile({ wort })),
};

/**
 * Öffnet die Quelle des Einkaufsplaners (lokaler Speicher `haus-ek_`).
 * @returns {ReturnType<typeof oeffneQuelle>}
 */
export const oeffneEinkaufsplaner = () => oeffneQuelle(DEMO_DATEN, { praefix: "ek_" });
