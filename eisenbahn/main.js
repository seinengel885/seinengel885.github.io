/* Verdrahtung: Spielschleife, Spielfeld-Größe, Kopfleiste, Speichern. */
import { meldeServiceWorkerAn } from "../shared/js/sw-anmelden.js";
import { BREITE, HOEHE } from "./geometrie.js";
import { zeigeLeiste } from "./leiste.js";
import { tick } from "./logik.js";
import { oeffneAusbau } from "./menue.js";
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
let pause = false;
let vorher = 0;
let gespeichert = 0;

function passeAn() {
  const rahmen = feld.parentElement?.getBoundingClientRect();
  if (!rahmen) return;
  const mass = Math.min(rahmen.width / BREITE, rahmen.height / HOEHE);
  feld.style.width = `${BREITE * mass}px`;
  feld.style.height = `${HOEHE * mass}px`;
  feld.width = Math.round(BREITE * mass * devicePixelRatio);
  feld.height = Math.round(HOEHE * mass * devicePixelRatio);
  stift.setTransform(feld.width / BREITE, 0, 0, feld.height / HOEHE, 0, 0);
}

function zeige() {
  zeichne(stift, spiel, vorher / 1000);
  zeigeLeiste(leiste, spiel);
  zeigeSteuer(spiel);
  el("eb-geld").textContent = `${spiel.geld} €`;
}

/** @param {number} jetzt */
function bild(jetzt) {
  // Nach einer Pause des Geräts nicht alles nachholen.
  const dt = Math.min(0.1, (jetzt - vorher) / 1000);
  vorher = jetzt;
  if (!pause && !document.querySelector("dialog[open]")) for (let i = 0; i < tempo; i++) tick(spiel, dt);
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

beiKlick("eb-pause", () => {
  pause = !pause;
  el("eb-pause").setAttribute("aria-pressed", String(pause));
  el("eb-pause").textContent = pause ? "Weiter" : "Pause";
});
beiKlick("eb-tempo", () => {
  tempo = tempo === 1 ? 2 : 1;
  el("eb-tempo").setAttribute("aria-pressed", String(tempo === 2));
});
beiKlick("eb-ausbau", () =>
  oeffneAusbau(spiel, (neu) => {
    if (neu) spiel = neu;
    speichere(spiel);
    delete leiste.dataset.stand;
  }),
);

document.addEventListener("visibilitychange", () => speichere(spiel));
new ResizeObserver(passeAn).observe(/** @type {HTMLElement} */ (feld.parentElement));
passeAn();
meldeServiceWorkerAn("sw.js");
requestAnimationFrame((jetzt) => {
  vorher = jetzt;
  requestAnimationFrame(bild);
});
