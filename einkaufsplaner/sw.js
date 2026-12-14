/* Service Worker des Einkaufsplaners: hält die App-Dateien für den Start ohne Netz bereit (Logik in shared/js/sw-cache.js).
   Neue Version: shared/version.js ändert sich, der Browser lädt den Worker neu, ein neuer Speicher entsteht. */
/** @type {any} */
const sw = self;
sw.importScripts("../shared/version.js", "../shared/js/sw-cache.js");
const nr = sw.SITE_VERSIONEN[0].nr;
for (const typ of ["install", "activate", "fetch", "message"]) {
  sw.addEventListener(typ, (/** @type {any} */ e) => sw.swCache.behandle(e, nr));
}
