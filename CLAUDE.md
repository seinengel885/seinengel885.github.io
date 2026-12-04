# Hinweise für Claude

- Sprache: Deutsch. Die App nutzen zwei Personen (Namen nur in der Datenbank, z. B. `allowed_users`).
- **Öffentliches Repo: nichts Persönliches auf GitHub.** Alles mit persönlichem Bezug – Namen, Familienbezüge, Gewohnheiten, Orte,
  auch wenn es Steuerelemente sind (z. B. wer ein Herz setzen kann) – steht nur in der Datenbank und wird zur Laufzeit geladen.
  Das gilt auch für Kommentare, Commit-Nachrichten, `version.js`, README und diese Datei. Vorschau und Tests nutzen erfundene Namen.
  README nur mit dem Nötigsten. `npm run check` enthält `pruefe-privat` (Wortliste lokal `.privat-wortliste.txt`, in CI Secret `PRIVAT_WORTLISTE`).
- **Auf GitHub nur Code, keine Inhalte** (Rezepte, Fotos usw. nur in Supabase). Nie Daten oder geheime Schlüssel ins Repo legen.
  Zugriff nur für Adressen in `public.allowed_users`.
- **Antworten kurz und stichpunktartig.** Keine langen Erklärungen, keine Wiederholung des Bisherigen.

## Ablauf nach Größe
| Größe | Vorgehen |
|---|---|
| Neue App, großes Feature, Architektur | `superpowers:brainstorming` → `writing-plans` → `subagent-driven-development` (TDD je Aufgabe, Review je Meilenstein) → `verification-before-completion` |
| Normale Änderung | kurzer Plan im Gespräch, Test zuerst, `check` grün, am Ende Review (`/code-review` oder Prüfer) |
| Kleinkram | direkt ändern, `check` grün |
| Fehler | immer `superpowers:systematic-debugging` |

- Rollen in `.claude/agents/`: `umsetzer` (sonnet, eine Aufgabe mit TDD), `sucher` (haiku, suchen), `testlaeufer` (haiku, Prüfungen), `pruefer` (opus, Review).
- `npm run check` (Biome, tsc, Vitest, Zeilen, CSS/HTML, jscpd, Migrationen, Privat) muss grün sein; der Stop-Hook führt ihn aus.
  `npm run e2e` (Playwright, Desktop + iPhone) vor jedem Push auf `main`.
- Modell: Opus beim Entwerfen, Sonnet bei Änderungen. Überblick: `docs/architektur.md`.

## Code
- Ursache beheben, nicht drumherum bauen. Erst prüfen, ob die native Browser-Funktion reicht; keine Hilfsskripte, die einen eigenen Fehler ausgleichen.
- Höchstens 300 Zeilen je JS-/CSS-Datei; eine Aufgabe je Modul, Logik getrennt vom DOM. Kein Inline-JS/-CSS in HTML.
- Farben, Abstände, Radien, Schriftgrößen nur als `var(--…)` aus `shared/css/tokens.css`; gemeinsame Klassen `.b-…`, app-eigene mit App-Präfix. Bausteine verwenden statt nachbauen.
- Vor neuem Handler/Klasse nach Gleichartigem suchen (jscpd). JSDoc an exportierten Funktionen.
- **Vor jeder Arbeit an der Oberfläche** `docs/wissen/README.md` lesen und die passenden Dateien laden (z. B. `eingabe-ios.md`: Bearbeiten ohne Rahmen und ohne Größenänderung, 16px; `ios-viewport.md`: Tastatur, kein `preventScroll` beim Fokussieren).
- **Scrollen auf dem iPhone:** Während einer Berührung führt Safari `scrollBy` doppelt aus; Position mit `scrollTo(0, Zielwert)` setzen. Safari kennt keinen Scroll-Anker (Chrome schon) – Tests in Chromium täuschen hier, ggf. Messzeile in der Vorschau.
- **Tastatur:** Das Feld über die iOS-Tastatur schiebt iOS selbst. Eigene Scrollgrenzen (z. B. Nachfedern) rechnen
  mit `visualViewport.height`, nicht mit `innerHeight` (bleibt auf dem iPhone bei offener Tastatur gleich).

## Apps
- Jedes Projekt ist ein Ordner (z. B. `einkaufsplaner/`, `todo/`), eingebunden mit `shared/js` und `shared/css`; Vorlage `_vorlage/`. Neue App: Skill `neue-app`.
- Neue Apps auf der Startseite `index.html` verlinken, mit eigenem Icon (`<ordner>/icons/`: `apple-touch-icon.png` 180 px, `icon-192.png`, `icon-512.png`) und `manifest.webmanifest`.
- Der Einkaufsplaner hat eigene Regeln: `einkaufsplaner/CLAUDE.md`.

## Datenbank
- Supabase-Projekt `ilozkxfqiqdyeejcddes`. Tabellen je App mit Präfix aus `<ordner>/app.json` (z. B. `vorlage_`), Gemeinsames `kern_` (`kern_verlauf`, `kern_push_abos`, `kern_mitteilungen`).
- Eigenes Präfix: ohne Rückfrage anlegen, ändern, Daten bearbeiten. Anderes oder kein Präfix (`docs`, `docs_history`, `allowed_users`, `private.*`, `kern_`): vorher beim Nutzer fragen.
- **Löschen** (`drop table`, `drop column`, `truncate`, `delete` ohne enge Bedingung): vorher im Klartext schreiben, was gelöscht wird (Tabelle/Spalte, Zahl der Zeilen), warum, und ob eine Sicherung existiert; erst nach Bestätigung.
- Daten per SQL ja; **Struktur nur mit Migration** (Datei unter `supabase/migrations/` + `apply_migration`, danach Advisors) – Ablauf im Skill `schema-aenderung`.
- Jede Tabelle: RLS über `private.is_allowed()`, Kommentare an Tabelle und Spalten, Verlauf eingeschaltet.
- Sicherung auf Zuruf: Dokumente aus `public.docs` (und Fotos) ins private Repo `seinengel885/backups` im Format von `tools/backup.mjs`.

## Vorschau und Live-Gang
- Claude arbeitet lokal, testet selbst (Playwright, `python3 -m http.server` im Vorschau-Ordner, keinen eigenen Testserver schreiben; die Vorschau trägt `<meta charset>`).
  Was nur in der Home-Bildschirm-App auftritt (z. B. Tastatur), zeigt die Vorschau nicht; dafür Bildschirmfotos aus Playwright.
- Vorschau: Artifact-Tool, `file_path` = `<ziel>/index.html`, `root` = `<ziel>`, `files` = Dateiliste; immer dieselbe Vorschau je App aktualisieren (neue Sitzung: erst `action: "read"`, dann mit `url` veröffentlichen).
  Einkaufsplaner: Befehl und Link in `einkaufsplaner/CLAUDE.md`; neue Apps: `tools/vorschau-app.mjs`.
- **Ungefragt:** Vor jeder Antwort, die eine Änderung am Code meldet, die Vorschau neu bauen und veröffentlichen, und den Link in der ersten Antwort jeder Sitzung nennen.
  Der Nutzer kommentiert direkt in der Vorschau; diese Kommentare kommen als „Artifact comment“ hier an und werden im jeweiligen Thread beantwortet.
- Ist eine Änderung fertig und getestet, fragt Claude, ob sie live gehen soll. Nach Zustimmung direkt auf `main` pushen (GitHub Pages liefert von `main` aus) –
  ohne Pull Request, ohne weitere Branches. Vorher `git fetch origin main` und `origin/main` mergen, nie mit force pushen. Den Arbeitsbranch darf Claude jederzeit pushen (Sicherung).
- **Bei jedem Push auf `main`: `shared/version.js` ergänzen**: oben in `SITE_VERSIONEN` einen Eintrag mit der nächsten `nr`, `stand` (Zeit Europe/Berlin) und `was` (kurz, was neu ist).
  Die Fußzeile jeder Seite zeigt „Version nr“; ein Tipp darauf klappt die letzten fünf Änderungen auf. Daran erkennt der Nutzer, ob GitHub Pages schon ausgeliefert hat.
  Jede Seite bindet dafür `shared/version.js` und `shared/footer.js` ein.

## Verweise
`docs/wissen/README.md` (Oberflächenwissen), `docs/architektur.md`, Skills `neue-app`, `schema-aenderung`.
