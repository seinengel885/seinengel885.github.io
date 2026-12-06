import { pushAktivieren, pushStatus } from "../shared/js/push.js";
import { oeffneQuelle } from "../shared/js/quelle.js";
import { toast } from "../shared/js/toast.js";
import { DEMO_EINTRAEGE } from "./demo-daten.js";
import { bearbeite } from "./formular.js";
import { zeigeListe } from "./liste.js";

const quelle = oeffneQuelle({ vorlage_eintraege: DEMO_EINTRAEGE });
const eintraege = quelle.tabelle("vorlage_eintraege");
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

const TEXTE = {
  "nicht-unterstuetzt": "Erst zum Home-Bildschirm hinzufügen (Teilen → Zum Home-Bildschirm)",
  "nicht-erlaubt": "Erinnerungen aktivieren",
  abgelehnt: "Erinnerungen in den Einstellungen erlauben",
  aktiv: "Erinnerungen sind aktiv",
};
const pushKnopf = /** @type {HTMLButtonElement} */ (document.getElementById("vl-push"));
// Demo: nichts Echtes (kein Service Worker, keine Erlaubnisfrage).
const pushZeigen = async () => {
  pushKnopf.textContent = TEXTE[quelle.demo ? "nicht-erlaubt" : await pushStatus()];
};
pushZeigen().catch(console.error);
pushKnopf.addEventListener("click", async () => {
  // Erlaubnis nur im Klick (iOS-Pflicht); in der Demo nur Hinweis.
  if (quelle.demo) return toast("Demo: keine echten Mitteilungen.");
  try {
    const stand = await pushAktivieren({ swUrl: "sw.js", scope: "./", speichern: quelle.aboSpeichern });
    toast(
      stand === "aktiv"
        ? "Erinnerungen sind aktiv."
        : TEXTE[stand === "abgelehnt" ? "abgelehnt" : "nicht-unterstuetzt"],
    );
  } catch (fehler) {
    console.error(fehler);
    toast("Das hat nicht geklappt.");
  }
  await pushZeigen();
});

document.getElementById("vl-test")?.addEventListener("click", () =>
  mitMeldung(async () => {
    await quelle.mitteilen({
      app: "vorlage",
      titel: "Test",
      text: "Push funktioniert.",
      ziel_url: "/_vorlage/",
      faellig_um: new Date(Date.now() + 60_000).toISOString(),
    });
    toast("Test-Mitteilung in 1 Minute geplant.");
  }),
);

await quelle.anmelden();
document.getElementById("vl-inhalt")?.removeAttribute("hidden");
eintraege.abo(zeige);
