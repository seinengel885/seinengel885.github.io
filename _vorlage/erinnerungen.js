import { pushAktivieren, pushStatus } from "../shared/js/push.js";
import { toast } from "../shared/js/toast.js";

const TEXTE = {
  "nicht-unterstuetzt": "Erst zum Home-Bildschirm hinzufügen (Teilen → Zum Home-Bildschirm)",
  "nicht-erlaubt": "Erinnerungen aktivieren",
  abgelehnt: "Erinnerungen in den Einstellungen erlauben",
  aktiv: "Erinnerungen sind aktiv",
};

/**
 * Verdrahtet Push-Knopf und Test-Knopf der Seite.
 * @param {ReturnType<typeof import("../shared/js/quelle.js").oeffneQuelle>} quelle Quelle der Seite (Demo oder echt)
 */
export function richteErinnerungenEin(quelle) {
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

  document.getElementById("vl-test")?.addEventListener("click", async () => {
    try {
      await quelle.mitteilen({
        app: "vorlage",
        titel: "Test",
        text: "Push funktioniert.",
        ziel_url: "/_vorlage/",
        faellig_um: new Date(Date.now() + 60_000).toISOString(),
      });
      toast("Test-Mitteilung in 1 Minute geplant.");
    } catch (fehler) {
      console.error(fehler);
      toast("Das hat nicht geklappt.");
    }
  });
}
