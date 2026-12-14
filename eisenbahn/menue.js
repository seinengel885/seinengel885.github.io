/* Bottom-Sheet „Ausbau“: Käufe, Neubeginn und Versionszeile. */
import { h } from "../shared/js/dom.js";
import { oeffneSheet } from "../shared/js/sheet.js";
import { angebote, kaufe } from "./kauf.js";
import { neuesSpiel } from "./logik.js";

/** @typedef {import("./welt.js").Spiel} Spiel */

/** Die Versionszeile (footer.js) steht im Sheet statt unter dem Spielfeld. */
const version = document.querySelector(".site-foot");
version?.remove();

/**
 * @param {Spiel} z
 * @param {(neu?: Spiel) => void} geaendert nach einem Kauf oder mit dem neuen Spiel
 */
export function oeffneAusbau(z, geaendert) {
  const liste = h("div", { class: "eb-angebote" });
  const fuelle = () =>
    liste.replaceChildren(
      ...angebote(z).map((a) => {
        const knopf = h(
          "button",
          { type: "button", class: "b-knopf eb-angebot", disabled: a.moeglich ? null : "" },
          h("span", {}, a.grund ? `${a.name} – ${a.grund}` : a.name),
          h("b", {}, `${a.preis} €`),
        );
        knopf.addEventListener("click", () => {
          kaufe(z, a.id);
          geaendert();
          fuelle();
        });
        return knopf;
      }),
    );
  fuelle();

  const neu = h("button", { type: "button", class: "b-knopf b-knopf--gefahr" }, "Neu beginnen");
  neu.addEventListener("click", () => {
    if (neu.dataset.sicher) {
      geaendert(neuesSpiel());
      sheet.schliessen();
      return;
    }
    neu.dataset.sicher = "1";
    neu.textContent = "Wirklich alles löschen?";
  });
  const inhalt = h("div", {}, liste, neu, version);
  const sheet = oeffneSheet(inhalt, { titel: "Ausbau" });
}
