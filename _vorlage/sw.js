/* Service Worker der Vorlage: hält die App-Dateien für den Start ohne Netz bereit (Logik in shared/js/sw-cache.js).
   Neue Version: shared/version.js ändert sich, der Browser lädt den Worker neu, ein neuer Speicher entsteht. */
/** @type {any} */
const sw = self;
sw.importScripts("../shared/version.js", "../shared/js/sw-cache.js");
const nr = sw.SITE_VERSIONEN[0].nr;
for (const typ of ["install", "activate", "fetch", "message"]) {
  sw.addEventListener(typ, (/** @type {any} */ e) => sw.swCache.behandle(e, nr));
}

/* erinnerungen:anfang */
// Push: zeigt Mitteilungen und öffnet beim Tippen die Ziel-Adresse.
sw.importScripts("sw-logik.js");
const { zielUrl, waehleFenster, leseNutzlast } = sw.swLogik;

sw.addEventListener("push", (/** @type {any} */ ereignis) => {
  const daten = leseNutzlast(ereignis.data);
  ereignis.waitUntil(
    sw.registration.showNotification(daten.titel, {
      body: daten.text ?? "",
      data: { url: zielUrl(daten.url, sw.registration.scope) },
      icon: "icons/icon-192.png",
    }),
  );
});

sw.addEventListener("notificationclick", (/** @type {any} */ ereignis) => {
  ereignis.notification.close();
  const scope = sw.registration.scope;
  const ziel = zielUrl(ereignis.notification.data?.url, scope);
  ereignis.waitUntil(
    sw.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (/** @type {any[]} */ fenster) => {
      const offen = waehleFenster(fenster, ziel, scope);
      if (!offen) return sw.clients.openWindow(ziel);
      try {
        const f = offen.url === ziel ? offen : await offen.navigate(ziel);
        return await (f ?? offen).focus();
      } catch {
        return sw.clients.openWindow(ziel);
      }
    }),
  );
});
/* erinnerungen:ende */
