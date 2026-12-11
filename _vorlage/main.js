import { zeigeOffline } from "../shared/js/offline-anzeige.js";
import { oeffneQuelle } from "../shared/js/quelle.js";
import { meldeServiceWorkerAn } from "../shared/js/sw-anmelden.js";
import { toast } from "../shared/js/toast.js";
import { DEMO_EINTRAEGE } from "./demo-daten.js";
import { richteErinnerungenEin } from "./erinnerungen.js";
import { bearbeite } from "./formular.js";
import { zeigeListe } from "./liste.js";

const quelle = oeffneQuelle({ vorlage_eintraege: DEMO_EINTRAEGE }, { praefix: "vorlage_" });
const eintraege = quelle.tabelle("vorlage_eintraege", { regeln: { sicher: { erledigt: false } } });
const ziel = /** @type {HTMLElement} */ (document.getElementById("vl-liste"));

/** @typedef {import("./eintrag-logik.js").Eintrag} Eintrag */

/**
 * Meldet einen Fehler per Hinweis und gibt ihn weiter (die Liste stellt dann den Haken zurück).
 * @param {() => Promise<unknown>} arbeit
 */
async function mitMeldung(arbeit) {
  try {
    await arbeit();
  } catch (fehler) {
    console.error(fehler);
    toast("Das hat nicht geklappt.");
    throw fehler;
  }
}

/** @param {import("../shared/js/tabelle.js").Zeile[]} zeilen */
function zeige(zeilen) {
  zeigeListe(ziel, /** @type {Eintrag[]} */ (zeilen), {
    abhaken: (id, wert) => mitMeldung(() => eintraege.aendern(id, { erledigt: wert })),
    bearbeiten: (zeile) =>
      bearbeite(
        zeile,
        async (w) => void (await eintraege.aendern(zeile.id, w)),
        () => eintraege.loeschen(zeile.id),
      ),
  });
}

document
  .getElementById("vl-neu")
  ?.addEventListener("click", () =>
    bearbeite(null, async (w) => void (await eintraege.anlegen({ ...w, erledigt: false }))),
  );

richteErinnerungenEin(quelle);

// Immer, auch in der Demo: App-Dateien für den Start ohne Netz.
meldeServiceWorkerAn("sw.js");

await quelle.anmelden();
document.getElementById("vl-inhalt")?.removeAttribute("hidden");
eintraege.abo(zeige);
zeigeOffline(/** @type {HTMLElement} */ (document.getElementById("vl-offline")), quelle.status);
