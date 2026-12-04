/**
 * Maskiert Text für den Einsatz in HTML-Zeichenketten.
 * @param {unknown} text
 * @returns {string}
 */
export function esc(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Erzeugt ein Element. `on…`-Attribute werden zu Listenern, `class` zu className,
 * alles andere zu Attributen. Strings werden Textknoten; null und false entfallen.
 * @param {string} tag
 * @param {Record<string, any> | null} [attrs]
 * @param {...(Node | string | number | null | false | undefined)} kinder
 * @returns {HTMLElement}
 */
export function h(tag, attrs, ...kinder) {
  const el = document.createElement(tag);
  for (const [name, wert] of Object.entries(attrs ?? {})) {
    if (wert == null || wert === false) continue;
    if (name.startsWith("on") && typeof wert === "function") el.addEventListener(name.slice(2), wert);
    else if (name === "class") el.className = wert;
    else el.setAttribute(name, wert === true ? "" : String(wert));
  }
  for (const kind of kinder) {
    if (kind == null || kind === false) continue;
    el.append(kind instanceof Node ? kind : document.createTextNode(String(kind)));
  }
  return el;
}
