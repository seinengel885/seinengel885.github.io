/* Reine Logik des Service Workers (klassisches Skript, per importScripts geladen; Tests laden es als Modul). */
(() => {
  /**
   * Ziel-Adresse der Mitteilung: nur gleiche Herkunft wie der Scope, sonst der Scope selbst.
   * @param {string | undefined} url relativ oder absolut
   * @param {string} scope Scope des Service Workers (absolut)
   * @returns {string}
   */
  function zielUrl(url, scope) {
    try {
      const ziel = new URL(url ?? "./", scope);
      return ziel.origin === new URL(scope).origin ? ziel.href : scope;
    } catch {
      return scope;
    }
  }

  /**
   * Wählt das Fenster, das zur Mitteilung passt: nur Fenster im Scope, bevorzugt genau das Ziel.
   * @template {{ url: string }} F
   * @param {F[]} fenster
   * @param {string} ziel
   * @param {string} scope
   * @returns {F | null}
   */
  function waehleFenster(fenster, ziel, scope) {
    const imScope = fenster.filter((f) => f.url.startsWith(scope));
    return imScope.find((f) => f.url === ziel) ?? imScope[0] ?? null;
  }

  /**
   * Liest die Nutzlast; bei fehlender oder kaputter Nutzlast ein Ersatztitel.
   * @param {{ json: () => any } | undefined | null} daten
   * @returns {{ titel: string, text?: string, url?: string }}
   */
  function leseNutzlast(daten) {
    try {
      const j = daten?.json();
      if (j && typeof j === "object") return { ...j, titel: j.titel || "Erinnerung" };
    } catch {
      // kaputte Nutzlast: Ersatztitel
    }
    return { titel: "Erinnerung" };
  }

  /** @type {any} */ (globalThis).swLogik = { zielUrl, waehleFenster, leseNutzlast };
})();
