import { oeffneQuelle } from "../shared/js/quelle.js";
import { toast } from "../shared/js/toast.js";
import { DEMO_EINTRAEGE } from "./demo-daten.js";
import { bearbeite } from "./formular.js";
import { zeigeListe } from "./liste.js";

const quelle = oeffneQuelle({ vorlage_eintraege: DEMO_EINTRAEGE });
const eintraege = quelle.tabelle("vorlage_eintraege");
const ziel = /** @type {HTMLElement} */ (document.getElementById("vl-liste"));

/** @param {() => Promise<unknown>} arbeit */
async function mitMeldung(arbeit) {
  try {
    await arbeit();
  } catch (fehler) {
    console.error(fehler);
    toast("Das hat nicht geklappt.");
  }
}

/** @typedef {import("../shared/types/db.js").Database["public"]["Tables"]["vorlage_eintraege"]["Row"]} Eintrag */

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
  ?.addEventListener("click", () => bearbeite(null, async (w) => void (await eintraege.anlegen(w))));

await quelle.anmelden();
document.getElementById("vl-inhalt")?.removeAttribute("hidden");
eintraege.abo(zeige);
