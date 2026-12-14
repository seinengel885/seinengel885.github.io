# Hinweise für Claude

- Sprache: Deutsch. Die App nutzen zwei Personen (Namen nur in der Datenbank, z. B. `allowed_users`).
- **Öffentliches Repo: nichts Persönliches auf GitHub.** Alles mit persönlichem Bezug – Namen, Familienbezüge, Gewohnheiten, Orte,
  auch wenn es Steuerelemente sind (z. B. wer ein Herz setzen kann) – steht nur in der Datenbank und wird zur Laufzeit geladen.
  Das gilt auch für Kommentare, Commit-Nachrichten, `version.js`, README und diese Datei. Vorschau und Tests nutzen erfundene Namen.
  README nur mit dem Nötigsten. `npm run check` enthält `pruefe-privat`; die Wortliste liegt lokal in `.privat-wortliste.txt` (gitignored, Quelle: Tabelle `kern_privat_begriffe`), in CI als Secret `PRIVAT_WORTLISTE`.
- **Auf GitHub nur Code, keine Inhalte** (Rezepte, Fotos usw. nur in Supabase). Nie Daten oder geheime Schlüssel ins Repo legen.
  Zugriff nur für Adressen in `public.allowed_users`.
- **Antworten kurz und stichpunktartig.** Keine langen Erklärungen, keine Wiederholung des Bisherigen.

## Ablauf nach Größe
| Größe | Vorgehen |
|---|---|
| Neue App, großes Feature, Architektur | `superpowers:brainstorming` → `writing-plans` → Umsetzung selbst (`executing-plans`, TDD je Aufgabe) → `verification-before-completion`. Eigene Prüfung (Prüfer-Helfer) nur für riskante Aufgaben: Datenverlust, Datenumzug, Rechte/Sicherheit, Live-Gang. Am Ende eine Gesamtprüfung. Helfer sparsam, günstigstes passendes Modell. |
| Normale Änderung | kurzer Plan im Gespräch, Test zuerst, `check` grün, am Ende Review (`/code-review` oder Prüfer) |
| Kleinkram | direkt ändern, `check` grün |
| Fehler | immer `superpowers:systematic-debugging` |

- Rollen in `.claude/agents/`: `umsetzer` (sonnet, eine Aufgabe mit TDD), `sucher` (haiku, suchen), `testlaeufer` (haiku, Prüfungen), `pruefer` (opus, Review).
- `npm run check` (Biome, tsc, Vitest, Zeilen, CSS/HTML, jscpd, Migrationen, Privat) muss grün sein; der Stop-Hook führt ihn aus.
  `npm run e2e` (Playwright, Desktop + iPhone) vor jedem Push auf `main`.

## Code
- Ursache beheben, nicht drumherum bauen. Erst prüfen, ob die native Browser-Funktion reicht; keine Hilfsskripte, die einen eigenen Fehler ausgleichen.
- Höchstens 300 Zeilen je JS-/CSS-Datei; eine Aufgabe je Modul, Logik getrennt vom DOM. Kein Inline-JS/-CSS in HTML. Jede Seite bindet `shared/version.js` und `shared/footer.js` ein (Pflicht).
- Farben, Abstände, Radien, Schriftgrößen nur als `var(--…)` aus `shared/css/tokens.css`; gemeinsame Klassen `.b-…`, app-eigene mit App-Präfix. Bausteine verwenden statt nachbauen.
- Vor neuem Handler/Klasse nach Gleichartigem suchen (jscpd). JSDoc an exportierten Funktionen.
- **Vor jeder Arbeit an der Oberfläche** `README.md` im App-Wissen lesen und die passenden Dateien laden: `projekte/apps/wissen/` im Repo `zentrale` (lokal `../wissen/`, in der Cloud `~/Claude/projekte/apps/wissen/`).

## Apps
- Jedes Projekt ist ein Ordner (z. B. `einkaufsplaner/`, `todo/`), eingebunden mit `shared/js` und `shared/css`; Vorlage `_vorlage/`. Neue App: Skill `neue-app`.
- Neue Apps auf der Startseite `index.html` verlinken, mit eigenem Icon (`<ordner>/icons/`: `apple-touch-icon.png` 180 px, `icon-192.png`, `icon-512.png`) und `manifest.webmanifest`.
- Der Einkaufsplaner hat eigene Regeln: `einkaufsplaner/CLAUDE.md`.

## Datenbank
- Supabase-Projekt `ilozkxfqiqdyeejcddes`. Tabellen je App mit Präfix aus `<ordner>/app.json`, Gemeinsames `kern_`.
- Eigenes Präfix: ohne Rückfrage anlegen, ändern, Daten bearbeiten. Anderes oder kein Präfix (`docs`, `docs_history`, `allowed_users`, `private.*`, `kern_`): vorher beim Nutzer fragen.
- **Löschen** (`drop table`, `drop column`, `truncate`, `delete` ohne enge Bedingung): vorher im Klartext schreiben, was gelöscht wird (Tabelle/Spalte, Zahl der Zeilen), warum, und ob eine Sicherung existiert; erst nach Bestätigung.
- Daten per SQL ja; **Struktur nur mit Migration** (Datei unter `supabase/migrations/` + `apply_migration`, danach Advisors) – Ablauf im Skill `schema-aenderung`.
- Jede Tabelle: RLS über `private.is_allowed()`, Kommentare an Tabelle und Spalten, Verlauf eingeschaltet.
- Sicherung: täglich per GitHub Actions im privaten Repo `seinengel885/backups` (`.github/workflows/sicherung.yml`: pg_dump + Fotos, mit Wiederherstellungsprobe); auf Zuruf dort „Run workflow“ (aktiv ab erstem grünen Lauf auf main von backups).

## Vorschau und Live-Gang
- Claude arbeitet lokal, testet selbst (Playwright; Testserver siehe `testen.md` im App-Wissen).
  Nur in der Home-Bildschirm-App Sichtbares (z. B. Tastatur): Bildschirmfotos aus Playwright.
- Vorschau: Artifact-Tool, `file_path` = `<ziel>/index.html`, `root` = `<ziel>`, `files` = Dateiliste; immer dieselbe Vorschau je App aktualisieren (neue Sitzung: erst `action: "read"`, dann mit `url` veröffentlichen).
  Bau für alle Apps: `node tools/vorschau-app.mjs <ordner> <ziel>`; Link der Einkaufsplaner-Vorschau in `einkaufsplaner/CLAUDE.md`.
  Vorlage-App (`_vorlage`): Link: https://claude.ai/artifact/ARby6KU2ED3z24NKthU2Bv
- **Ungefragt:** Vor jeder Antwort, die eine Änderung am Code meldet, die Vorschau neu bauen und veröffentlichen, und den Link in der ersten Antwort jeder Sitzung nennen.
  Der Nutzer kommentiert direkt in der Vorschau; diese Kommentare kommen als „Artifact comment“ hier an und werden im jeweiligen Thread beantwortet.
- Ist eine Änderung fertig und getestet, fragt Claude, ob sie live gehen soll. Nach Zustimmung direkt auf `main` pushen (GitHub Pages liefert von `main` aus) –
  ohne Pull Request, ohne weitere Branches. Vorher `git fetch origin main` und `origin/main` mergen, nie mit force pushen. Den Arbeitsbranch darf Claude jederzeit pushen (Sicherung).
- **Bei jedem Push auf `main`: `shared/version.js` ergänzen**: oben in `SITE_VERSIONEN` einen Eintrag mit der nächsten `nr`, `stand` (Zeit Europe/Berlin) und `was` (kurz, was neu ist). Näheres: `docs/architektur.md`.

## Verweise
App-Wissen `projekte/apps/wissen/` im Repo `zentrale` (lokal `../wissen/`, in der Cloud `~/Claude/projekte/apps/wissen/`), `docs/architektur.md` (Module, Datenfluss, Push, Version, Modellempfehlung), Skills `neue-app`, `schema-aenderung`.
