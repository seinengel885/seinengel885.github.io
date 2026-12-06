import { h } from "./dom.js";
import { folgeTastatur } from "./viewport.js";

/**
 * Öffnet ein Bottom-Sheet als natives modales `<dialog>`: Esc, Fokusfalle und
 * Hintergrund (::backdrop) kommen vom Browser. Tipp auf den Hintergrund schließt.
 * @param {HTMLElement} inhalt
 * @param {{titel?: string, fuss?: HTMLElement | HTMLElement[]}} [opt] `fuss`: Knopfleiste, die unter dem scrollenden Inhalt bleibt (`.b-sheet__fuss`)
 * @returns {{schliessen(): void}}
 */
export function oeffneSheet(inhalt, opt = {}) {
  const vorher = document.activeElement;
  const dialog = /** @type {HTMLDialogElement} */ (
    h(
      "dialog",
      { class: "b-sheet", "aria-label": opt.titel },
      opt.titel ? h("h2", { class: "b-sheet__titel" }, opt.titel) : null,
      h("div", { class: "b-sheet__inhalt" }, inhalt),
      opt.fuss ? h("div", { class: "b-sheet__fuss" }, ...[opt.fuss].flat()) : null,
    )
  );
  let offen = true;
  const keinTastaturFolgen = folgeTastatur(dialog);
  const schliessen = () => {
    if (!offen) return;
    offen = false;
    keinTastaturFolgen();
    dialog.close();
    dialog.remove();
    if (vorher instanceof HTMLElement) vorher.focus();
  };
  // Padding ist 0: Ein Klick, dessen Ziel das Dialogelement selbst ist, traf den Hintergrund.
  dialog.addEventListener("click", (ereignis) => {
    if (ereignis.target === dialog) schliessen();
  });
  dialog.addEventListener("close", schliessen);
  document.body.append(dialog);
  dialog.showModal();
  return { schliessen };
}
