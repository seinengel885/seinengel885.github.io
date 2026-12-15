/* Bottom-Sheets: „Ausbau“ mit Käufen und Versionszeile, „Neu beginnen“ mit Rückfrage. */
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
 * @param {() => void} geaendert nach einem Kauf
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

  oeffneSheet(h("div", {}, liste, version), { titel: "Ausbau" });
}

/** Fragt nach, bevor der Spielstand gelöscht wird. @param {(neu: Spiel) => void} neu bekommt das neue Spiel */
export function oeffneNeubeginn(neu) {
  const ja = h("button", { type: "button", class: "b-knopf b-knopf--gefahr" }, "Alles löschen und neu beginnen");
  const nein = h("button", { type: "button", class: "b-knopf" }, "Abbrechen");
  const sheet = oeffneSheet(h("p", {}, "Geld, Wagen, Gleise und Ausbau gehen verloren."), {
    titel: "Neu beginnen?",
    fuss: [nein, ja],
  });
  nein.addEventListener("click", () => sheet.schliessen());
  ja.addEventListener("click", () => {
    neu(neuesSpiel());
    sheet.schliessen();
  });
}
