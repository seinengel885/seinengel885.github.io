/* Start des Einkaufsplaners: Anmeldung, Daten (lokal zuerst, dann Server), Fotos und Service Worker.
   Übergibt alles dem Seitenskript in index.html (window.ekStart) und den Rezepten (window.Rezepte.start). */
import { zeigeOffline } from "../shared/js/offline-anzeige.js";
import { meldeServiceWorkerAn } from "../shared/js/sw-anmelden.js";
import { client } from "../shared/js/supabase.js";
import { alsFelder, alsItem, auftragAusfuehren, ladeEinkauf, ordneLogos } from "./daten/einkauf.js";
import { oeffneFotos } from "./daten/fotos.js";
import { erfahrungAusZeile, ladePlan, tagAusZeile } from "./daten/plan.js";
import { oeffneEinkaufsplaner } from "./daten/quelle.js";
import { ladeRezepte } from "./daten/rezepte.js";

const w = /** @type {any} */ (window);
// Name im Fotospeicher (Ordner im Bucket); der Einkaufsplaner heißt dort weiter so.
const FOTO_ORDNER = "einkaufsplan";

async function starten() {
  // Immer, auch in der Demo: App-Dateien für den Start ohne Netz.
  meldeServiceWorkerAn("sw.js");
  const quelle = oeffneEinkaufsplaner();
  const person = await quelle.anmelden();
  // Wolke mit Zahl der wartenden Änderungen, sichtbar nur offline oder solange etwas wartet.
  zeigeOffline(/** @type {HTMLElement} */ (document.getElementById("ek-offline")), quelle.status);
  const auftraege = quelle.tabelle("ek_auftraege");
  w.ekStart?.({
    person,
    einkauf: ladeEinkauf(quelle),
    plan: ladePlan(quelle),
    rezepte: ladeRezepte(quelle),
    fotos: oeffneFotos(quelle.demo ? null : client(), w.BACKEND_CONFIG?.bucket ?? "bilder", FOTO_ORDNER),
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
