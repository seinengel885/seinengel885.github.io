/** @typedef {{ endpoint: string, p256dh: string, auth_schluessel: string, geraet: string }} PushAbo */
/** @typedef {'nicht-unterstuetzt'|'nicht-erlaubt'|'abgelehnt'|'aktiv'} PushStatus */

/**
 * Wandelt einen Base64url-Text (z. B. den öffentlichen VAPID-Schlüssel) in Bytes.
 * @param {string} s
 * @returns {Uint8Array<ArrayBuffer>}
 */
export function urlB64ZuBytes(s) {
  const b64 = s
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(s.length / 4) * 4, "=");
  return Uint8Array.from(atob(b64), (z) => z.charCodeAt(0));
}

/** Gibt es Push in dieser Umgebung? Auf dem iPhone fehlt `PushManager` außerhalb der Home-Bildschirm-App. */
function pushUnterstuetzt() {
  return "PushManager" in window && "serviceWorker" in navigator && typeof Notification !== "undefined";
}

/**
 * Aktueller Stand der Mitteilungen: „aktiv“ nur mit Erlaubnis UND vorhandenem Push-Abo dieses Geräts.
 * @returns {Promise<PushStatus>}
 */
export async function pushStatus() {
  if (!pushUnterstuetzt()) return "nicht-unterstuetzt";
  if (Notification.permission === "denied") return "abgelehnt";
  if (Notification.permission !== "granted") return "nicht-erlaubt";
  const registrierung = await navigator.serviceWorker.getRegistration();
  return (await registrierung?.pushManager.getSubscription()) ? "aktiv" : "nicht-erlaubt";
}

/**
 * Fragt die Erlaubnis, meldet den Service Worker an und speichert das Push-Abo.
 * Muss direkt im Klick-Handler aufgerufen werden (iOS verlangt eine Nutzergeste), vor dem ersten `await` wird die Erlaubnis angefragt.
 * @param {{ swUrl: string, scope: string, speichern: (abo: PushAbo) => Promise<void> }} opt
 * @returns {Promise<'aktiv'|'abgelehnt'|'nicht-unterstuetzt'>}
 */
export async function pushAktivieren({ swUrl, scope, speichern }) {
  // Ohne await vor der Erlaubnisfrage (iOS verlangt die Nutzergeste), daher nur synchrone Prüfungen.
  if (!pushUnterstuetzt()) return "nicht-unterstuetzt";
  if (Notification.permission === "denied") return "abgelehnt";
  const erlaubnis = await Notification.requestPermission();
  if (erlaubnis !== "granted") return "abgelehnt";
  await navigator.serviceWorker.register(swUrl, { scope });
  const sw = await navigator.serviceWorker.ready;
  const abo = await sw.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlB64ZuBytes(/** @type {any} */ (globalThis).BACKEND_CONFIG.vapid),
  });
  const { endpoint, keys } = abo.toJSON();
  await speichern({
    endpoint: /** @type {string} */ (endpoint),
    p256dh: keys?.p256dh ?? "",
    auth_schluessel: keys?.auth ?? "",
    geraet: navigator.userAgent,
  });
  return "aktiv";
}
