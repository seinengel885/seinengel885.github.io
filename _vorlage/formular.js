import { h } from "../shared/js/dom.js";
import { oeffneSheet } from "../shared/js/sheet.js";
import { pruefeEintrag } from "./eintrag-logik.js";

/** @typedef {import("../shared/types/db.js").Database["public"]["Tables"]["vorlage_eintraege"]["Row"]} Zeile */
/** @typedef {{ titel: string, erinnerung_um: string | null }} Werte */

/** @param {number} n */
const zwei = (n) => String(n).padStart(2, "0");

/**
 * Zeit für `datetime-local` (Ortszeit des Geräts).
 * @param {string | null | undefined} iso
 * @returns {string}
 */
function alsFeldwert(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}T${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
}

/**
 * Öffnet das Bearbeiten-Sheet für einen Eintrag (`null` = neu). Speichern sperrt sich bis zum Ende
 * des Speicherns; bei Erfolg schließt das Sheet, bei Fehler bleibt es offen.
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
      "aria-label": "Titel",
      enterkeyhint: "done",
    })
  );
  titel.value = zeile?.titel ?? "";
  const zeit = /** @type {HTMLInputElement} */ (
    h("input", { class: "b-feld", name: "erinnerung", type: "datetime-local", "aria-label": "Erinnerung" })
  );
  const anfangswert = alsFeldwert(zeile?.erinnerung_um);
  zeit.value = anfangswert;
  const meldung = h("p", { class: "b-fehlertext", role: "alert" });
  const speichernKnopf = /** @type {HTMLButtonElement} */ (
    h("button", { class: "b-knopf", type: "submit", "data-speichern": true }, "Speichern")
  );
  const loeschKnopf = loeschen
    ? /** @type {HTMLButtonElement} */ (
        h("button", { class: "b-knopf b-knopf--gefahr", type: "button", "data-loeschen": true }, "Löschen")
      )
    : null;
  const fuss = h("div", { class: "b-sheet__fuss vl-fuss" }, loeschKnopf, speichernKnopf);
  const formular = h("form", { novalidate: true, class: "vl-formular" }, titel, zeit, meldung, fuss);
  const sheet = oeffneSheet(formular, { titel: zeile ? "Eintrag bearbeiten" : "Neuer Eintrag" });

  /** @param {() => Promise<void>} arbeit */
  async function sperre(arbeit) {
    speichernKnopf.disabled = true;
    if (loeschKnopf) loeschKnopf.disabled = true;
    try {
      await arbeit();
      sheet.schliessen();
    } catch (fehler) {
      console.error(fehler);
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
