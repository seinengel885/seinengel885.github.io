/* Verdrahtung: Spielschleife, Spielfeld-Größe, Kopfleiste, Speichern. */
import { meldeServiceWorkerAn } from "../shared/js/sw-anmelden.js";
import { BREITE, HOEHE } from "./geometrie.js";
import { bauOrt, zeigeLeiste } from "./leiste.js";
import { tick } from "./logik.js";
import { oeffneAusbau, oeffneNeubeginn } from "./menue.js";
import { PULT } from "./netz.js";
import { ladeSpiel, speichere } from "./speicher.js";
import { verbinde, zeigeSteuer } from "./steuer.js";
import { zeichne } from "./zeichnen.js";

/** @param {string} id */
const el = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const feld = /** @type {HTMLCanvasElement} */ (el("eb-feld"));
const stift = /** @type {CanvasRenderingContext2D} */ (feld.getContext("2d"));
const leiste = el("eb-leiste");

let spiel = ladeSpiel();
let tempo = 1;
let vorher = 0;
let gespeichert = 0;

function passeAn() {
  const rahmen = el("eb-rahmen").getBoundingClientRect();
  const mass = Math.min(rahmen.width / BREITE, rahmen.height / HOEHE);
  feld.style.width = `${BREITE * mass}px`;
  feld.style.height = `${HOEHE * mass}px`;
  feld.width = Math.round(BREITE * mass * devicePixelRatio);
  feld.height = Math.round(HOEHE * mass * devicePixelRatio);
  const pult = /** @type {HTMLElement} */ (feld.nextElementSibling);
  pult.style.width = `${(BREITE - PULT.x) * mass}px`;
  pult.style.height = `${(HOEHE - PULT.y) * mass}px`;
  stift.setTransform(feld.width / BREITE, 0, 0, feld.height / HOEHE, 0, 0);
}

function zeige() {
  zeichne(stift, spiel, vorher / 1000, bauOrt(spiel));
  zeigeLeiste(leiste, spiel);
  zeigeSteuer(spiel);
  el("eb-geld").textContent = `${spiel.geld} €`;
}

/** @param {number} jetzt */
function bild(jetzt) {
  // Nach einer Pause des Geräts nicht alles nachholen.
  const dt = Math.min(0.1, (jetzt - vorher) / 1000);
  vorher = jetzt;
  if (!document.querySelector("dialog[open]")) tick(spiel, dt * tempo);
  zeige();
  if (jetzt - gespeichert > 2000) {
    gespeichert = jetzt;
    speichere(spiel);
  }
  requestAnimationFrame(bild);
}

verbinde(() => spiel);

/** @param {string} id @param {() => void} tun */
const beiKlick = (id, tun) => el(id).addEventListener("click", tun);

beiKlick("eb-tempo", () => {
  tempo = tempo === 1 ? 1.5 : 1;
  el("eb-tempo").setAttribute("aria-pressed", String(tempo !== 1));
});
beiKlick("eb-ausbau", () =>
  oeffneAusbau(spiel, () => {
    speichere(spiel);
    delete leiste.dataset.stand;
  }),
);

beiKlick("eb-neu", () =>
  oeffneNeubeginn((neu) => {
    spiel = neu;
    speichere(spiel);
    delete leiste.dataset.stand;
  }),
);

document.addEventListener("visibilitychange", () => speichere(spiel));
new ResizeObserver(passeAn).observe(el("eb-rahmen"));
passeAn();
meldeServiceWorkerAn("sw.js");
requestAnimationFrame((jetzt) => {
  vorher = jetzt;
  requestAnimationFrame(bild);
});
