/* Service Worker der Vorlage: zeigt Push-Mitteilungen und öffnet beim Tippen die Ziel-Adresse. */
/** @type {any} */
const sw = self;

sw.addEventListener("push", (/** @type {any} */ ereignis) => {
  const daten = ereignis.data?.json() ?? {};
  ereignis.waitUntil(
    sw.registration.showNotification(daten.titel ?? "Mitteilung", {
      body: daten.text ?? "",
      data: { url: daten.url ?? "./" },
      icon: "icons/icon-192.png",
    }),
  );
});

sw.addEventListener("notificationclick", (/** @type {any} */ ereignis) => {
  ereignis.notification.close();
  const ziel = new URL(ereignis.notification.data?.url ?? "./", sw.registration.scope).href;
  ereignis.waitUntil(
    sw.clients.matchAll({ type: "window", includeUncontrolled: true }).then((/** @type {any[]} */ fenster) => {
      const offen = fenster.find((f) => f.url === ziel) ?? fenster[0];
      if (offen) {
        if ("navigate" in offen && offen.url !== ziel) offen.navigate(ziel);
        return offen.focus();
      }
      return sw.clients.openWindow(ziel);
    }),
  );
});
