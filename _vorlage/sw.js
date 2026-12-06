/* Service Worker der Vorlage: zeigt Push-Mitteilungen und öffnet beim Tippen die Ziel-Adresse. */
/** @type {any} */
const sw = self;
sw.importScripts("sw-logik.js");
const { zielUrl, waehleFenster, leseNutzlast } = sw.swLogik;

// Neue Version sofort übernehmen.
sw.addEventListener("install", () => sw.skipWaiting());
sw.addEventListener("activate", (/** @type {any} */ e) => e.waitUntil(sw.clients.claim()));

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
