# Web-Push auf dem iPhone

Quellen: WebKit-Blog „Web Push for Web Apps on iOS and iPadOS“ (iOS 16.4); MDN „Push API“. Wo unbelegt: **auf dem Gerät bestätigen**.

- **Nur Home-Bildschirm-App:** `PushManager` und `Notification` gibt es nur, wenn die Seite zum Home-Bildschirm hinzugefügt wurde (Safari-Tab: nicht vorhanden). Ohne Unterstützung Hinweis „Zum Home-Bildschirm hinzufügen“ zeigen.
- **Erlaubnis nur nach Klick:** `Notification.requestPermission()` direkt im Klick-Handler, vor dem ersten `await` (Nutzergeste). Keine Anfrage beim Seitenstart.
- **„aktiv“ = Erlaubnis und Abo:** Erlaubnis allein genügt nicht; `pushManager.getSubscription()` muss ein Abo liefern (Abo kann entfallen, z. B. nach 404/410 vom Push-Dienst). Bei 404/410 löscht `send-push` das Abo in `kern_push_abos`; das Gerät meldet sich beim nächsten Aktivieren neu an.
- **Scope je App:** Jede App hat einen eigenen Service Worker im App-Ordner (Scope = Ordner). `notificationclick` nur Fenster im eigenen Scope nutzen, sonst `clients.openWindow`.
- **Stille Pushes vermeiden:** Jede Push-Nachricht muss eine sichtbare Mitteilung zeigen (`userVisibleOnly: true`); auch bei kaputter Nutzlast ein Ersatztitel anzeigen. Safari kann das Abo sonst entziehen (auf dem Gerät bestätigen, ab wie vielen).
- **Ziel-Adresse:** nur Pfade derselben Seite, die Datenbank prüft `ziel_url like '/%'`; der Service Worker fällt bei fremder Herkunft auf den Scope zurück.
- **Test-Mitteilung:** In der Vorlage der Knopf „Test-Mitteilung in 1 Minute“ (Eintrag in `kern_mitteilungen`, Versand durch den Minutentakt). Auf dem Gerät prüfen, nicht im Headless-Browser.

## Neue App mit Erinnerungen
- Migrationsmuster: `supabase/migrations/20261206120355_vorlage_erinnerung.sql` (Erinnerungs-Trigger auf der App-Tabelle).
- Im Trigger `app = '<ordner>'` und `ziel_url = '/<ordner>/'` setzen; gleiche Kennung wie `erinnerungen.js` nach dem Kopieren.
- `revoke execute on function … from public, anon, authenticated, service_role` für die Trigger-Funktion.
- Ohne Erinnerungen: `node tools/neue-app.mjs … --ohne-erinnerungen`, keine Erinnerungs-Migration.
- iOS-Regeln: siehe oben (nur Home-Bildschirm-App, Erlaubnis nur im Klick, keine stillen Pushes).
