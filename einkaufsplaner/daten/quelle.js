/* Datenquelle des Einkaufsplaners: Supabase (lokal zuerst) oder Demo mit erfundenen Beispieldaten. */
import { oeffneQuelle } from "../../shared/js/quelle.js";
import { DEMO_DATEN } from "./demo.js";

/**
 * Öffnet die Quelle des Einkaufsplaners (lokaler Speicher `haus-ek_`).
 * @returns {ReturnType<typeof oeffneQuelle>}
 */
export const oeffneEinkaufsplaner = () => oeffneQuelle(DEMO_DATEN, { praefix: "ek_" });
