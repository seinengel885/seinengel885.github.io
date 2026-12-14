/* Spielstand im Browser des Geräts. */
import { neuesSpiel } from "./logik.js";

const SCHLUESSEL = "kleinbahn-v1";

/** @returns {import("./welt.js").Spiel} */
export function ladeSpiel() {
  const text = localStorage.getItem(SCHLUESSEL);
  return text ? JSON.parse(text) : neuesSpiel();
}

/** @param {import("./welt.js").Spiel} z */
export function speichere(z) {
  localStorage.setItem(SCHLUESSEL, JSON.stringify(z));
}
