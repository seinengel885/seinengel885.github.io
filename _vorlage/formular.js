import { h } from "../shared/js/dom.js";
import { oeffneSheet } from "../shared/js/sheet.js";
import { toast } from "../shared/js/toast.js";
import { pruefeEintrag } from "./eintrag-logik.js";

/** @typedef {import("./eintrag-logik.js").Eintrag} Zeile */
/** @typedef {{ titel: string, erinnerung_um: string | null }} Werte */

const FORMULAR_ID = "vl-eintrag-formular";

/** @param {number} n */
const zwei = (n) => String(n).padStart(2, "0");

/**
 * Zeit für `datetime-local`. Grenze: Das Feld kennt nur die Ortszeit des Geräts; die Anzeige in der Liste
 * rechnet dagegen nach Europe/Berlin. Steht das Gerät in einer anderen Zeitzone, weichen beide ab.
 * @param {Date} d
 * @returns {string}
 */
function alsFeldzeit(d) {
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}T${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
}

/**
 * Zeit für `datetime-local` (Ortszeit des Geräts, siehe `alsFeldzeit`).
 * @param {string | null | undefined} iso
 * @returns {string}
 */
function alsFeldwert(iso) {
  if (!iso) return "";
  return alsFeldzeit(new Date(iso));
}

/**
 * Öffnet das Bearbeiten-Sheet für einen Eintrag (`null` = neu). Speichern sperrt sich bis zum Ende
 * des Speicherns; bei Erfolg schließt das Sheet, bei Fehler bleibt es offen. Wurde das Sheet inzwischen
 * geschlossen (Esc, Tipp daneben), meldet ein Fehler sich per Hinweis (Toast).
 * @param {Zeile | null} zeile
 * @param {(werte: Werte) => Promise<void>} speichern
 * @param {() => Promise<void>} [loeschen] nur für vorhandene Einträge
 * @returns {void}
 */
export function bearbeite(zeile, speichern, loeschen) {
  const titel = /** @type {HTMLInputElement} */ (
    h("input", {
      class: "b-feld",
      name: "titel",
      type: "text",
      placeholder: "Titel",
      maxlength: 200,
      "aria-label": "Titel",
      enterkeyhint: "done",
    })
  );
  titel.value = zeile?.titel ?? "";
  const zeit = /** @type {HTMLInputElement} */ (
    h("input", {
      class: "b-feld",
      name: "erinnerung",
      type: "datetime-local",
      "aria-label": "Erinnerung",
      min: alsFeldzeit(new Date()),
    })
  );
  const anfangswert = alsFeldwert(zeile?.erinnerung_um);
  zeit.value = anfangswert;
  const meldung = h("p", { class: "b-fehlertext", role: "alert" });
  const speichernKnopf = /** @type {HTMLButtonElement} */ (
    h("button", { class: "b-knopf", type: "submit", form: FORMULAR_ID, "data-speichern": true }, "Speichern")
  );
  const loeschKnopf = loeschen
    ? /** @type {HTMLButtonElement} */ (
        h("button", { class: "b-knopf b-knopf--gefahr", type: "button", "data-loeschen": true }, "Löschen")
      )
    : null;
  const formular = h("form", { id: FORMULAR_ID, novalidate: true, class: "vl-formular" }, titel, zeit, meldung);
  const sheet = oeffneSheet(formular, {
    titel: zeile ? "Eintrag bearbeiten" : "Neuer Eintrag",
    fuss: [loeschKnopf, speichernKnopf].filter((k) => k != null),
  });

  /** @param {() => Promise<void>} arbeit */
  async function sperre(arbeit) {
    speichernKnopf.disabled = true;
    if (loeschKnopf) loeschKnopf.disabled = true;
    try {
      await arbeit();
      sheet.schliessen();
    } catch (fehler) {
      console.error(fehler);
      if (!formular.isConnected) {
        toast("Das hat nicht geklappt.");
        return;
      }
      meldung.textContent = "Das hat nicht geklappt. Bitte noch einmal versuchen.";
      speichernKnopf.disabled = false;
      if (loeschKnopf) loeschKnopf.disabled = false;
    }
  }

  formular.addEventListener("submit", (e) => {
    e.preventDefault();
    if (speichernKnopf.disabled) return;
    meldung.textContent = "";
    const bisher = zeile?.erinnerung_um ?? null;
    // Feld unverändert: gespeicherten Wert behalten (das Feld kennt nur Minuten)
    const erinnerung = zeit.value === anfangswert ? bisher : zeit.value ? new Date(zeit.value).toISOString() : null;
    /** @type {Werte} */
    const werte = { titel: titel.value.trim(), erinnerung_um: erinnerung };
    const fehler = pruefeEintrag(werte, new Date(), bisher);
    if (fehler) {
      meldung.textContent = fehler;
      return;
    }
    sperre(() => speichern(werte));
  });
  loeschKnopf?.addEventListener("click", () => {
    if (!loeschen) return;
    if (loeschKnopf.dataset.sicher !== "ja") {
      loeschKnopf.dataset.sicher = "ja";
      loeschKnopf.textContent = "Endgültig löschen?";
      return;
    }
    sperre(loeschen);
  });
}
