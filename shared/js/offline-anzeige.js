/**
 * Offline-Anzeige: durchgestrichene Wolke und Zahl der noch nicht übertragenen Änderungen.
 * @typedef {{ online: boolean, wartend: number }} Netzstand
 */

const SVG = "http://www.w3.org/2000/svg";

/**
 * Baut das Symbol (Wolke mit Strich) als Inline-SVG.
 * @returns {SVGElement}
 */
function wolke() {
  const svg = document.createElementNS(SVG, "svg");
  for (const [name, wert] of Object.entries({
    width: "20",
    height: "20",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(name, wert);
  for (const d of ["M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9.5 4 4 0 0 1 17.5 18Z", "M4 4l16 16"]) {
    const pfad = document.createElementNS(SVG, "path");
    pfad.setAttribute("d", d);
    svg.append(pfad);
  }
  return svg;
}

/**
 * Zeigt den Netzstand in `ziel` (Klasse `.b-offline`): unsichtbar, solange online und nichts wartet.
 * @param {HTMLElement} ziel
 * @param {{ abo: (cb: (s: Netzstand) => void) => () => void }} status `quelle.status`
 * @returns {() => void} beendet die Anzeige
 */
export function zeigeOffline(ziel, status) {
  ziel.classList.add("b-offline");
  ziel.setAttribute("role", "status");
  const zahl = document.createElement("span");
  zahl.className = "b-offline__zahl";
  ziel.replaceChildren(wolke(), zahl);
  return status.abo(({ online, wartend }) => {
    ziel.hidden = online && wartend === 0;
    ziel.classList.toggle("b-offline--aus", !online);
    zahl.textContent = wartend ? String(wartend) : "";
    ziel.title = online ? "Änderungen werden übertragen" : "Offline";
  });
}
