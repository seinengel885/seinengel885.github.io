# Hinweise für Claude

- Sprache: Deutsch. Die App nutzen zwei Personen (Namen nur in der Datenbank, z. B. `allowed_users`).
- **Öffentliches Repo: nichts Persönliches auf GitHub.** Alles mit persönlichem Bezug – Namen, Familienbezüge, Gewohnheiten, Orte,
  auch wenn es Steuerelemente sind (z. B. wer ein Herz setzen kann) – steht nur in der Datenbank und wird zur Laufzeit geladen.
  Das gilt auch für Kommentare, Commit-Nachrichten, `version.js`, README und diese Datei. Vorschau und Tests nutzen erfundene Namen.
  README nur mit dem Nötigsten. `npm run check` enthält `pruefe-privat`. Ohne Wortliste blockt die Prüfung, nie mit `--no-verify` umgehen. Die Wortliste liegt lokal in `.privat-wortliste.txt` (gitignored, Quelle: Tabelle `kern_privat_begriffe`), in CI als Secret `PRIVAT_WORTLISTE`. Fehlt die Datei (neuer Klon, Cloud): `select begriff from public.kern_privat_begriffe` per Supabase lesen und je Zeile ein Begriff schreiben; Worktrees nutzen die des Haupt-Klons. Commits nur mit neutralem Namen und GitHub-noreply-Adresse (`git config user.name` / `user.email`).
- **Auf GitHub nur Code, keine Inhalte** (Rezepte, Fotos usw. nur in Supabase). Nie Daten oder geheime Schlüssel ins Repo legen.
  Zugriff nur für Adressen in `public.allowed_users`.
- **Antworten kurz und stichpunktartig.** Keine langen Erklärungen, keine Wiederholung des Bisherigen.

## Ablauf
- Allgemeines Vorgehen steht in `PROGRAMMIEREN.md` (Repo `zentrale`, lokal `../../../PROGRAMMIEREN.md`, in der Cloud `~/Claude/PROGRAMMIEREN.md`).
- Riskante Aufgaben (Datenverlust, Datenumzug, Rechte/Sicherheit, erster Live-Gang einer App) von `pruefer` gegenlesen lassen. Die übrigen Rollen in `.claude/agents/` (`umsetzer`, `sucher`, `testlaeufer`) sind ein Angebot.
- `.githooks/pre-commit` führt `npm run check` bei jedem Commit aus, `.githooks/pre-push` die Privat-Prüfung beim Push (`npm ci` richtet die Hooks ein). `check` darum nicht zusätzlich vorher starten.
- Browser-Tests vor dem Push nach Reichweite: nur eine App geändert → `npm run e2e -- <ordner>`; `shared/` (außer dem Eintrag in `version.js`), `_vorlage/` oder Test-Werkzeuge geändert → `npm run e2e` komplett; nur Doku oder `.claude/` → keine. GitHub prüft nach dem Push alles. Rote Altlasten in fremden Dateien gleich beheben.
- Tests mit vielen Punktpaaren: ein `expect` am Ende statt je Paar (sonst Zeitlimit).

## Code
- **Was in mehreren Apps gleich ist, liegt in `shared/`;** im App-Ordner steht nur, was die App unterscheidet. Varianten als Option am gemeinsamen Baustein. Braucht eine zweite App etwas Vorhandenes, zieht es nach `shared/` um. Dubletten prüft jscpd nur in `shared/`, `_vorlage/` und `tools/`, zwischen Apps also selbst darauf achten.
- Erst prüfen, ob die native Browser-Funktion reicht.
- Höchstens 300 Zeilen je JS-/CSS-Datei; eine Aufgabe je Modul, Logik getrennt vom DOM. Kein Inline-JS/-CSS in HTML. Jede Seite bindet `shared/version.js` und `shared/footer.js` ein (Pflicht).
- Farben, Abstände, Radien, Schriftgrößen nur als `var(--…)` aus `shared/css/tokens.css`; gemeinsame Klassen `.b-…`, app-eigene mit App-Präfix.
- JSDoc an exportierten Funktionen.
- **Vor jeder Arbeit an der Oberfläche** `README.md` im App-Wissen lesen und die passenden Dateien laden: `projekte/apps/wissen/` im Repo `zentrale` (lokal `../wissen/`, in der Cloud `~/Claude/projekte/apps/wissen/`).

## Apps
- Jedes Projekt ist ein Ordner (z. B. `einkaufsplaner/`, `eisenbahn/`), eingebunden mit `shared/js` und `shared/css`; Vorlage `_vorlage/`. Neue App: Skill `neue-app`.
- Neue Apps auf der Startseite `index.html` verlinken, mit eigenem Icon (`<ordner>/icons/`: `apple-touch-icon.png` 180 px, `icon-192.png`, `icon-512.png`) und `manifest.webmanifest`.
- Eigene Regeln haben der Einkaufsplaner (`einkaufsplaner/CLAUDE.md`) und die Kleinbahn (`eisenbahn/CLAUDE.md`).

## Datenbank
- Supabase-Projekt `ilozkxfqiqdyeejcddes`. Tabellen je App mit Präfix aus `<ordner>/app.json`, Gemeinsames `kern_`.
- Eigenes Präfix: ohne Rückfrage anlegen, ändern, Daten bearbeiten. Anderes oder kein Präfix (`docs`, `docs_history`, `allowed_users`, `private.*`, `kern_`): vorher beim Nutzer fragen.
- **Löschen** (`drop table`, `drop column`, `truncate`, `delete` ohne enge Bedingung): vorher im Klartext schreiben, was gelöscht wird (Tabelle/Spalte, Zahl der Zeilen), warum, und ob eine Sicherung existiert; erst nach Bestätigung.
- Daten per SQL ja; **Struktur nur mit Migration** (Datei unter `supabase/migrations/` + `apply_migration`, danach Advisors) – Ablauf im Skill `schema-aenderung`.
- Jede Tabelle: RLS über `private.is_allowed()`, Kommentare an Tabelle und Spalten, Verlauf eingeschaltet.
- Sicherung: täglich per GitHub Actions im privaten Repo `seinengel885/backups` (`.github/workflows/sicherung.yml`: pg_dump + Fotos, mit Wiederherstellungsprobe); auf Zuruf dort „Run workflow“ (aktiv ab erstem grünen Lauf auf main von backups).

## Testen und Live-Gang
- Claude arbeitet lokal, testet selbst (Playwright; Testserver siehe `testen.md` im App-Wissen).
  Nur in der Home-Bildschirm-App Sichtbares (z. B. Tastatur): Bildschirmfotos aus Playwright.
- **Keine Artefakt-Vorschau:** Etwas ist entweder ein Artefakt oder eine App, nie beides.
- Ist eine Änderung fertig und getestet (`check` und die passenden Browser-Tests grün, siehe „Ablauf“), geht Claude ohne Rückfrage live (dauerhaft erlaubt): direkt auf `main` pushen (GitHub Pages liefert von `main` aus) –
  ohne Pull Request, ohne weitere Branches. Vorher `git fetch origin main` und `origin/main` mergen, nie mit force pushen. Den Arbeitsbranch darf Claude jederzeit pushen (Sicherung).
- **Fertig ist erst, wenn die GitHub-Prüfung `check` grün ist:** nach jedem Push im Hintergrund abwarten (`https://api.github.com/repos/seinengel885/seinengel885.github.io/actions/runs?head_sha=<sha>`), bei Rot selbst beheben.
- **Bei jedem Push auf `main`, der ausgelieferte Dateien ändert (App-Ordner, `shared/`, Startseite): `shared/version.js` ergänzen**, sonst laden die Apps den alten Stand aus dem Speicher. Reine Doku, Tests, Werkzeuge und `.claude/` brauchen keinen Eintrag. Oben in `SITE_VERSIONEN` einen Eintrag mit der nächsten `nr`, `stand` (Zeit Europe/Berlin) und `was` (kurz, was neu ist). Näheres: `docs/architektur.md`.

## Verweise
App-Wissen `projekte/apps/wissen/` im Repo `zentrale` (lokal `../wissen/`, in der Cloud `~/Claude/projekte/apps/wissen/`), `docs/architektur.md` (Module, Datenfluss, Push, Version, Modellempfehlung), Skills `neue-app`, `schema-aenderung`.
