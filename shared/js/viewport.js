/**
 * Hält Größe und Lage des sichtbaren Bereichs (visualViewport) als CSS-Variablen an einem Element,
 * damit fixierte Flächen auf dem iPhone über der Tastatur bleiben (App-Wissen in zentrale: projekte/apps/wissen/ios-viewport.md):
 * `--vv-oben` und `--vv-hoehe` (sichtbarer Bereich) sowie `--kb` (Tastaturhöhe, erst ab 60 px, sonst 0).
 * Gerollt wird nicht: Felder im Fluss rollt iOS selbst über die Tastatur.
 * @param {HTMLElement} el
 * @returns {() => void} beendet die Beobachtung
 */
export function folgeTastatur(el) {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  const setze = () => {
    const kb = window.innerHeight - vv.height - vv.offsetTop;
    el.style.setProperty("--vv-oben", `${vv.offsetTop}px`);
    el.style.setProperty("--vv-hoehe", `${vv.height}px`);
    el.style.setProperty("--kb", `${kb >= 60 ? kb : 0}px`);
  };
  vv.addEventListener("resize", setze);
  vv.addEventListener("scroll", setze);
  setze();
  return () => {
    vv.removeEventListener("resize", setze);
    vv.removeEventListener("scroll", setze);
  };
}
