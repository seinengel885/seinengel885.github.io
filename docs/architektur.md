# Architektur (Überblick)

Kleine Web-Apps auf GitHub Pages, Daten und Anmeldung über Supabase. Kein Build-Schritt für die Apps; Prüfungen laufen mit Node (`npm run check`, `npm run e2e`).

## Module
- `shared/css/`: `tokens.css` (einzige Quelle für Farben, Abstände, Radien, Schriften, hell/dunkel), `basis.css`, `bausteine/*.css` (Klassen `.b-…`).
- `shared/js/`: ES-Module, je Datei eine Aufgabe: `quelle.js` (Datenzugriff), `tabelle.js` (Tabellen mit Live-Abo), `anmeldung.js`, `sheet.js`, `toast.js`, `push.js`.
- `_vorlage/`: Vorlage-App (Präfix in `app.json`); neue Apps entstehen als Kopie (Skill `neue-app`).
- `einkaufsplaner/`: nutzt `shared/js` (Datenschicht in `daten/`), Oberfläche teils Altbestand; eigene Regel-Datei.
- `supabase/migrations/`, `supabase/functions/send-push/`: Struktur und Push-Versand.
- `tools/`: Prüfungen (`check.mjs`, `pruefe-*`), Vorschau (`vorschau-app.mjs`).

## Datenfluss
UI (`main.js`, DOM-Module) → `quelle.js` → `tabelle.js` → Supabase (echt) oder Demo-Daten (Vorschau, E2E; gleiche Schnittstelle, kein Netz).
- Logik ist rein und testbar, DOM-Code getrennt.
- Änderungen anderer Geräte kommen per Realtime (`postgres_changes`) in `tabelle.js` an.
- Tabellen: Präfix je App (`app.json`), Gemeinsames `kern_…`; jede Änderung landet alt in `kern_verlauf`.

## Datenbank
- Neue Tabellen haben keine Standardrechte für `anon`, `authenticated` und `service_role`; jede Tabelle braucht in einer Migration `revoke all … from anon, authenticated, service_role` und `grant select, insert, update, delete … to authenticated` (nur diese vier Rechte, kein `with grant option`; bei „ohne Richtlinie“ gar keinen grant; nie an `anon`/`public`). `pruefe-migrationen` prüft das.
- Rauchprobe immer als `authenticated` (`set local role authenticated` + `request.jwt.claims`), nie als Besitzerrolle.

## Version
`shared/version.js` (`SITE_VERSIONEN`: `nr`, `stand`, `was`) und `shared/footer.js` zeigen „Version nr“ in der Fußzeile jeder Seite; ein Tipp klappt die letzten fünf Änderungen auf. So sieht man, ob GitHub Pages schon ausgeliefert hat.

## Push-Weg
App trägt fällige Mitteilung in `kern_mitteilungen` ein → Zeitplan (`pg_cron`, jede Minute) ruft Edge Function `send-push` → Web Push (VAPID) → Apple-Push-Dienst → iPhone (PWA auf dem Home-Bildschirm).
- Abos je Gerät in `kern_push_abos`; abgelaufene werden gelöscht.
- Jede App hat einen eigenen Service Worker im App-Ordner; `main.js` meldet ihn beim Start an (`sw-anmelden.js`). Er hält die App-Dateien offline bereit (`sw-cache.js`: aus dem Speicher, im Hintergrund erneuern; Speicher `app-<ordner>-<nr>` je App und Version aus `version.js`; nie Supabase).
- `push.js` nutzt diese Anmeldung und fragt die Erlaubnis erst nach einem Tipp.
- Empfänger einer Vorlage-Erinnerung ist, wer den Eintrag zuletzt bearbeitet hat. Wechselt ein Gerät zwischen Personen, scheitert das Speichern des Abos (Upsert) an RLS – gewollt: fremde Abos werden nicht übernommen.
- `send-push` beansprucht fällige Mitteilungen atomar (`kern_mitteilungen_beanspruchen`, setzt `gesendet_um`) und trägt danach nur noch `fehler` ein; ein Fehlschlag wird nicht erneut versucht. Ein abgebrochener Lauf lässt beanspruchte Mitteilungen mit `gesendet_um`, aber ohne `fehler` zurück; sie werden nicht erneut gesendet.
- Der private Schlüssel liegt nur als Secret der Edge Function, der öffentliche in `shared/config.js`.

## Modellempfehlung
- Sonnet (mittlerer Aufwand) bei Änderungen; übersieht es etwas, `/effort high`.
- Opus beim Entwerfen neuer Apps, beim Umbau von Architektur oder Daten und bei unklaren Fehlern, gleich beim Chatstart.
- Rollen der Subagenten: `.claude/agents/`.
