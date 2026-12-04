import { h } from "./dom.js";

/** @type {HTMLElement | null} */
let aktuell = null;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let zeitgeber;

/**
 * Zeigt eine kurze Meldung; ein neuer Toast ersetzt den alten.
 * @param {string} text
 * @param {number} [dauerMs]
 */
export function toast(text, dauerMs = 3000) {
  clearTimeout(zeitgeber);
  aktuell?.remove();
  const el = h("div", { class: "b-toast", role: "status" }, text);
  aktuell = el;
  document.body.append(el);
  zeitgeber = setTimeout(() => {
    el.remove();
    if (aktuell === el) aktuell = null;
  }, dauerMs);
}
