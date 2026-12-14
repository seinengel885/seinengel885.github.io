/* Startet Einkaufsliste, Wochenplan und Erfahrungen auf den Zeilen-Tabellen und übergibt sie der Seite
   (window.ekStart im Seitenskript). Rezepte laufen bis zu ihrer Umstellung noch über shared/backend.js. */
import { client } from "../shared/js/supabase.js";
import { alsFelder, alsItem, auftragAusfuehren, ladeEinkauf, ordneLogos } from "./daten/einkauf.js";
import { erfahrungAusZeile, ladePlan, tagAusZeile } from "./daten/plan.js";
import { oeffneEinkaufsplaner } from "./daten/quelle.js";

const w = /** @type {any} */ (window);

async function starten() {
  if (w.backend?.demo) w.DEMO = true;
  const quelle = oeffneEinkaufsplaner();
  // Erst nach der Anmeldung über backend.js: dieselbe Sitzung (Speicher haus-auth) gilt dann auch hier.
  await w.backend?.ready;
  await quelle.anmelden();
  const auftraege = quelle.tabelle("ek_auftraege");
  w.ekStart?.({
    einkauf: ladeEinkauf(quelle),
    plan: ladePlan(quelle),
    alsItem,
    alsFelder,
    ordneLogos,
    tagAusZeile,
    erfahrungAusZeile,
    /** @param {(a: any[]) => void} cb */
    auftraege: (cb) => auftraege.abo(cb),
    /** @param {any} a @param {(a: any) => unknown} tun */
    auftragAusfuehren: (a, tun) => (quelle.demo ? Promise.resolve(false) : auftragAusfuehren(client(), a, tun)),
  });
}

starten().catch((fehler) => {
  console.error("Einkaufsplaner konnte nicht starten:", fehler);
  w.ekFehler?.(fehler);
});
