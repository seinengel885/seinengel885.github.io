/**
 * Meldet den Service Worker der App an (Scope = App-Ordner) und gibt ihm die Dateien, die die Seite schon geladen hat:
 * Beim ersten Besuch kommen sie vor der Übernahme durch den Service Worker, er speichert sie dann nachträglich.
 * Ohne Unterstützung oder bei Fehlern (z. B. in der Vorschau) läuft die App ohne Offline-Speicher weiter.
 * @param {string} swUrl Adresse des Service Workers relativ zur Seite, z. B. `sw.js`
 * @returns {Promise<void>}
 */
export async function meldeServiceWorkerAn(swUrl) {
  if (!navigator.serviceWorker) return;
  try {
    // updateViaCache "none": eine neue version.js (per importScripts) wird ohne HTTP-Zwischenspeicher bemerkt.
    await navigator.serviceWorker.register(swUrl, { scope: "./", updateViaCache: "none" });
    const registrierung = await navigator.serviceWorker.ready;
    const urls = [location.href, ...performance.getEntriesByType("resource").map((e) => e.name)];
    registrierung.active?.postMessage({ typ: "speichern", urls });
  } catch (fehler) {
    console.warn("Service Worker nicht angemeldet:", fehler);
  }
}
