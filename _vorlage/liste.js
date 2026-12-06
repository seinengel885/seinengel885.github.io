import { h } from "../shared/js/dom.js";
import { sortiere, zeitText } from "./eintrag-logik.js";

/** @typedef {import("../shared/types/db.js").Database["public"]["Tables"]["vorlage_eintraege"]["Row"]} Zeile */

/**
 * Zeichnet die Liste der Einträge (sortiert: offen vor erledigt) in `ziel`.
 * Titel werden nur als Text eingesetzt.
 * @param {HTMLElement} ziel
 * @param {Zeile[]} zeilen
 * @param {{ abhaken(id: string, wert: boolean): void, bearbeiten(zeile: Zeile): void }} aktionen
 * @returns {void}
 */
export function zeigeListe(ziel, zeilen, aktionen) {
  if (zeilen.length === 0) {
    ziel.replaceChildren(h("p", { class: "b-karte__text" }, "Noch nichts eingetragen."));
    return;
  }
  const jetzt = new Date();
  const liste = h(
    "ul",
    { class: "b-liste" },
    ...sortiere(zeilen).map((z) => {
      const haken = /** @type {HTMLInputElement} */ (
        h("input", { class: "b-haken", type: "checkbox", "aria-label": "Erledigt" })
      );
      haken.checked = z.erledigt;
      haken.addEventListener("click", () => aktionen.abhaken(z.id, haken.checked));
      return h(
        "li",
        { class: `b-zeile${z.erledigt ? " vl-erledigt" : ""}` },
        haken,
        h(
          "button",
          { class: "b-zeile__text vl-titel", type: "button", onclick: () => aktionen.bearbeiten(z) },
          z.titel,
        ),
        z.erinnerung_um ? h("span", { class: "b-zeile__wert" }, zeitText(z.erinnerung_um, jetzt)) : null,
      );
    }),
  );
  ziel.replaceChildren(liste);
}
