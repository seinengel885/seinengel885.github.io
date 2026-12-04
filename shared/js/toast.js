import { h } from "./dom.js";

/** @type {HTMLElement | null} */
let region = null;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let zeitgeber;

/**
 * Zeigt eine kurze Meldung; ein neuer Toast ersetzt den alten.
 * Der Toast ist ein manuelles Popover (Top-Layer) und liegt damit auch über einem offenen modalen Dialog.
 * Die Live-Region bleibt im Dokument und wird erst nach dem Einblenden befüllt, damit Screenreader sie ansagen.
 * @param {string} text
 * @param {number} [dauerMs]
 */
export function toast(text, dauerMs = 3000) {
  clearTimeout(zeitgeber);
  if (!region?.isConnected) {
    region = h("div", { class: "b-toast", role: "status", popover: "manual" });
    document.body.append(region);
  }
  const el = region;
  // Erneutes Einblenden bringt den Toast wieder nach oben, falls inzwischen ein Dialog aufging.
  el.hidePopover();
  el.showPopover();
  el.textContent = text;
  zeitgeber = setTimeout(() => el.hidePopover(), dauerMs);
}
