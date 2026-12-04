# Entwurf: Fundament für saubere Web-Apps (seinengel885.github.io + Supabase)

Stand: 2026-12-04 · Zielrepo: `seinengel885/seinengel885.github.io` (öffentlich, GitHub Pages von `main`)
Ablage nach Übernahme: `docs/superpowers/specs/2026-12-04-app-fundament-design.md`
Dieses Dokument enthält bewusst nichts Persönliches, weil es ins öffentliche Repo kommt.

## 1. Absicht

Künftige Apps sollen ohne Vibe Coding entstehen. Gemeint ist Code, der

- **sauber und nicht redundant** ist: zentrales CSS, wiederverwendete Bausteine, keine Kopien,
- **günstig durchsuchbar und änderbar** ist: kleine Dateien, damit Claude nur liest, was nötig ist,
- auf einer **relationalen Datenbank** steht statt auf JSON-Dokumenten, damit SQL-Abfragen billig sind,
- **keine persönlichen Daten** enthält, weil das Repo öffentlich ist,
- durch **Tests und automatische Prüfungen** abgesichert ist und nicht vom Ermessen des Modells abhängt,
- **Token spart**, indem Arbeit an günstigere Subagenten geht, wo es passt.

Bisherige Probleme, die der Auslöser sind:

- Der Einkaufsplaner hat eine `index.html` mit 132 KB, davon 104 KB Inline-JS.
- Die ToDo-App (Artefakt) hat eine `app.js` mit 262 KB.
- Jede Änderung kostet entsprechend viele Token.
- Die Datenbank besteht nur aus einer Dokument-Tabelle `public.docs` (app, collection, id, data jsonb), einer 1:1-Kopie des Artefakt-Speichers.
- Früher standen persönliche Daten im Code.
- Es gibt keine Tests, nur Sichtprüfung über die Vorschau.
- Superpowers ist installiert, wurde aber kaum benutzt.

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**

1. Ordnerstruktur, Regeln und Werkzeuge für neue Apps (Weg A, siehe Abschnitt 4).
2. Zentrales CSS-System und gemeinsame JS-Module in `shared/`.
3. Datenbank-Konventionen samt einem gemeinsamen Kern: Verlauf, Push-Abos, Mitteilungs-Warteschlange.
4. Web Push für iOS-PWAs (Home-Bildschirm), einmal gebaut und für alle Apps nutzbar.
5. `npm run check` als einziger Prüfbefehl, der zuverlässig läuft: per Hook in Claude Code und per GitHub Actions in CI.
6. Superpowers wird verbindlich genutzt, mit festen Subagenten-Rollen und Modellwahl.
7. Das iOS-Erfahrungswissen aus dem Konto-Skill `artefakt-bau` zieht nach `docs/wissen/` ins Repo. Der Skill wird zum Wegweiser.
8. Eine **Vorlage-App** `_vorlage/`, die jedes Bauteil einmal nutzt: Anmeldung, Tabelle, Live-Aktualisierung, CSS-Bausteine, Push, Tests. Sie ist Kopiervorlage und Nachweis zugleich, kein Produkt.

**Nicht-Ziele**

- Kein Umbau des Einkaufsplaners und keine Datenmigration aus `public.docs`. Das kommt später als eigenes Projekt.
- Kein Umzug der ToDo-App (Artefakt). Auch das kommt später.
- Kein Build-Schritt, kein Framework (React, Vue o. Ä.), kein TypeScript-Übersetzen.

**Anti-Ziele** (wäre ein Fehlschlag, selbst wenn es technisch läuft)

- Der Einkaufsplaner funktioniert danach nicht mehr wie vorher.
- Persönliche Daten (Namen, Familienbezüge, Gewohnheiten, Orte, Adressen) landen im Repo, in Commits, Kommentaren oder Tests.
- Die Prüfungen sind so langsam oder geschwätzig, dass sie umgangen werden oder viele Token fressen.
- Überbau: Abstraktionen „für später“, die die Vorlage nicht braucht.
- Eine aufgeblähte `CLAUDE.md`. Sie wird in jeder Sitzung geladen und kostet jedes Mal Token.

## 3. Rahmenbedingungen

- **Repo öffentlich, Auslieferung über GitHub Pages direkt von `main`**, ohne Build. Was im Repo liegt, wird ausgeliefert.
- **Supabase-Projekt** `ilozkxfqiqdyeejcddes` (eu-central-1, Free-Tarif). Zugriff nur für Adressen in `public.allowed_users` über `private.is_allowed()`. Die bestehenden Migrationen liegen unter `supabase/migrations/`. *(Stand 2026-12-04: Bei fünf Dateien weicht die Versionsnummer im Dateinamen um Sekunden von der DB ab; sie werden auf die DB-Nummern umbenannt, Inhalt unverändert. Kein WebKit im Container: das iPhone-Projekt läuft als Chromium mit Emulation. `pg_cron`/`pg_net` noch nicht installiert.)*
- **Nutzung vor allem als PWA auf dem iPhone** (Home-Bildschirm), dazu am Windows-PC. Zwei Nutzer.
- **Live-Gang (Entscheidung des Nutzers):** Keine Aufteilung in mehrere Freigaben. Der Nutzer sieht sich das Ergebnis zuerst in der **Vorschau** an (siehe unten) und sagt dann „pushe“. Voraussetzung: Review gemacht, `check` und `e2e` grün. Auf den eigenen Arbeitsbranch darf jederzeit gepusht werden.
- **Schnell ansehen ohne Push:**
  - In der Cloud-Sitzung: die bestehende Vorschau als Artefakt (`tools/vorschau.mjs`) mit Demo-Daten. Sie wird für die neuen Module erweitert und gleich mitgeliefert.
  - Auf dem Laptop (Claude Code unter Windows): Repo lokal mit einem einfachen HTTP-Server öffnen, mit echten Daten. Dafür kommt `http://localhost:<port>` zu den erlaubten Redirect-Adressen der Supabase-Anmeldung. Push-Mitteilungen gehen erst auf der Live-Adresse.
- **Bestehende Regeln in `CLAUDE.md` gelten weiter:**
  - auf `main` pushen erst nach Zustimmung des Nutzers, nie force
  - bei jedem Push einen Eintrag in `shared/version.js`
  - Vorschau über `tools/vorschau.mjs` und das Artifact-Tool
  - Schemaänderungen als Migration anwenden und ablegen, danach Advisors prüfen
  - Sprache Deutsch
- **Cloud-Container:** Linux, Chromium und Playwright sind vorinstalliert (`require('playwright')` geht ohne Installation; pinnt das Projekt eine andere Version, `executablePath: '/opt/pw-browsers/chromium'`). Docker gibt es nicht, also keinen lokalen Supabase-Stack.
- Die Datenbank wird über die Supabase-MCP-Verbindung bearbeitet. Diese arbeitet mit Admin-Rechten und umgeht RLS.
- Die Daten ändert auch der Chat (claude.ai) per SQL. Die Struktur ändert nur Claude Code.

## 4. Betrachtete Wege (entschieden: A)

**A) Ohne Build-Schritt: native ES-Module + JSDoc-Typprüfung (gewählt)**

- Die Dateien im Repo werden so ausgeliefert, wie sie sind, aufgeteilt in kleine Module (`<script type="module">`, `import`/`export`).
- Typen über JSDoc-Kommentare, geprüft mit `tsc --noEmit` (`checkJs`).
- Werkzeuge (Tests, Linter usw.) gibt es nur als devDependencies, sie werden nie ausgeliefert.
- Vorteile: Was Claude liest, ist was läuft. Wenig Werkzeug, billige Änderungen, passt zum Bestand.

**B) Vite + TypeScript, Build per GitHub Actions**

- Strengere Typen, aber eine zusätzliche Build-Kette. Bricht der Build, geht nichts live.
- Für die App-Größe mehr Aufwand als Nutzen. Verworfen.

Der Nutzer hat sich für A entschieden.

## 5. Entwurf

### 5.1 Ordnerstruktur (Ziel)

```
CLAUDE.md                 kurz: Grundregeln + Verweise (Ziel < ~80 Zeilen)
package.json              nur devDependencies + Skripte (check, test, e2e, …)
biome.json, tsconfig.json (checkJs, noEmit), jscpd-Konfiguration
.github/workflows/check.yml
.claude/
  settings.json           Rechte + Hook (siehe 5.6)
  agents/                 Subagenten-Rollen mit Modell (siehe 5.7)
  skills/
    neue-app/             Vorlage kopieren, Startseite, Icons, Manifest, Schema
    schema-aenderung/     Migration schreiben, anwenden, Kommentare, Advisors, Verlauf
docs/
  wissen/                 iOS-/Web-App-Erfahrungswissen (aus artefakt-bau, siehe 5.8)
  architektur.md          kurzer Überblick: Module, Datenfluss, Push-Weg
  superpowers/specs/, superpowers/plans/
shared/
  css/
    tokens.css            einzige Quelle für Farben, Abstände, Radien, Schriften, Schatten (hell/dunkel)
    basis.css             Reset, body, safe-area, Typografie
    bausteine/*.css       je Baustein eine Datei (Knopf, Karte, Liste, Feld, Chip, Sheet, Toast, Kopfleiste …)
  js/                     ES-Module, je Datei eine Aufgabe (Supabase-Client, Anmeldung, Tabellenzugriff
                          mit Live-Abo, Push-Anmeldung, UI-Helfer wie Sheet/Toast/Esc-Handling …)
  backend.js, demo-backend.js   ALT, unverändert für den Einkaufsplaner
  vendor/, icons/, version.js, footer.js, config.js   wie bisher (config.js bekommt den öffentlichen VAPID-Schlüssel)
_vorlage/                 Vorlage-App (siehe 5.9); index.html + main.js + kleine Module + app.css + Tests
einkaufsplaner/           unverändert; sein fachlicher Teil der bisherigen CLAUDE.md zieht nach einkaufsplaner/CLAUDE.md
supabase/
  migrations/
  functions/send-push/
tools/
  pruefe-zeilen.mjs       Höchstgröße je Datei
  pruefe-privat.mjs       Persönliche-Daten-Check (siehe 5.5)
  pruefe-migrationen.mjs  Tabellen/Spalten mit Kommentar, RLS an (statische Prüfung der SQL-Dateien)
  … bestehende Werkzeuge bleiben
```

### 5.2 Regeln für den Code

- **Kleine Dateien:**
  - Höchstens **300 Zeilen** je JS- oder CSS-Datei in `shared/` und in neuen Apps. Das prüft `pruefe-zeilen.mjs`.
  - Altbestand (Einkaufsplaner, `shared/backend.js`, `vendor/`) steht auf einer Ausnahmeliste, die nur schrumpfen darf.
- **Eine Aufgabe je Modul.** Logik (rein, testbar) ist getrennt von DOM-Code.
- **HTML-Seiten enthalten kein Inline-JS und kein Inline-CSS.** Nur Verweise auf `main.js` und CSS-Dateien.
- **CSS:**
  - Farben, Abstände, Radien und Schriftgrößen kommen nur als Variablen aus `tokens.css`. Hart kodierte Werte außerhalb von `tokens.css` lehnt die Prüfung ab. Wie genau das geprüft wird (Biome-Regel oder eigenes Skript), entscheidet der Builder.
  - Gemeinsame Bausteine haben das Präfix `.b-…`, app-eigene Klassen das Präfix der App (z. B. `.vl-…`). Das verhindert Klassen-Kollisionen, ein bekanntes Problem aus `artefakt-bau`.
  - Soll etwas aussehen wie ein Baustein, wird der Baustein verwendet und nicht nachgebaut.
- **Keine Dubletten:**
  - jscpd über `shared/` und neue Apps. Schwelle so niedrig, dass kopierte Blöcke ab ~10 Zeilen auffallen.
  - Vor einem neuen Handler oder einer neuen Klasse wird nach Gleichartigem gesucht. Diese Regel stammt aus `artefakt-bau`.
- **JSDoc-Typen** an exportierten Funktionen. Prüfung mit `tsc --noEmit`.
- **Formatierung und Lint mit Biome**, eine Konfiguration für alles.
- **Ursache beheben statt drumherum bauen.** Die bestehende Regel gilt weiter.

### 5.3 Datenbank-Konventionen

- **Relationale Tabellen mit echten Fremdschlüsseln, Prüfregeln (`check`, `not null`) und Indizes.** `public.docs` bleibt nur für den Altbestand.
- **Ort der Tabellen (Entscheidung des Nutzers):** alle in `public`, getrennt durch **Präfix je App** (`vorlage_…`, später z. B. `todo_…`). Gemeinsames hat das Präfix `kern_` (statt eines Schemas `kern`; überall in diesem Dokument ist `kern.x` als `kern_x` zu lesen). Auch Funktionen und Trigger einer App tragen ihr Präfix.
- **Wer darf was ändern (Entscheidung des Nutzers):**
  - Eine Sitzung, die an App X arbeitet, ändert Tabellen mit Präfix `x_` **ohne Rückfrage**: anlegen, ändern, Daten bearbeiten.
  - Ausnahme (vom Nutzer bestätigt): Was Daten unwiederbringlich vernichtet (`drop table`, `drop column`, `truncate`, `delete` ohne enge Bedingung), braucht vorher eine Bestätigung. Die Sitzung schreibt dazu **im Klartext**, was gelöscht wird (Tabelle/Spalte, Zahl der betroffenen Zeilen), **warum**, und ob eine Sicherung davon existiert. Der Verlauf rettet Zeilen, aber keine gelöschte Tabelle.
  - Alles mit anderem Präfix, ohne Präfix (`docs`, `docs_history`, `allowed_users`, `private.*`) oder mit `kern_` braucht eine Rückfrage beim Nutzer.
  - Ein `PreToolUse`-Hook auf `mcp__Supabase__apply_migration` und `mcp__Supabase__execute_sql` prüft grob, ob schreibendes SQL nur Objekte des aktuellen Präfixes nennt, und verlangt sonst eine Bestätigung. **Präfix je App (Entscheidung des Nutzers):** Jede App legt ihr Präfix selbst fest, in `<ordner>/app.json` (`{"praefix": "vorlage_"}`). Der Hook erlaubt die Präfixe der Apps, deren Ordner auf dem Arbeitsbranch geändert sind (gegenüber `origin/main` und ungesichert); sonst fragt er nach.
- **Pflicht für jede Tabelle:**
  - `id uuid primary key default gen_random_uuid()`, `erstellt_am`, `geaendert_am` (Trigger), `geaendert_von` (`auth.uid()`)
  - RLS an, Richtlinie über `(select private.is_allowed())`
  - **`comment on table` und `comment on column` für jede Spalte.** Damit versteht jeder Claude, auch im Chat ohne Repo, die Struktur per Abfrage. `pruefe-migrationen.mjs` erzwingt das.
- **Verlauf:**
  - Ein generischer Trigger schreibt den alten Stand jeder Änderung und Löschung als jsonb nach `kern.verlauf` (Schema, Tabelle, Zeilen-id, alt, Vorgang, Zeit, Person).
  - So lässt sich jede Änderung zurückholen, auch nach einem Fehler über die Admin-Verbindung.
  - Neue Tabellen schalten den Verlauf mit einer Zeile ein.
- **Live-Aktualisierung** über Supabase Realtime (`postgres_changes`) auf den App-Tabellen.
- **Migrationen** als Dateien unter `supabase/migrations/`, angewendet per MCP `apply_migration`, danach `get_advisors` (Sicherheit). Der Ablauf steht im Repo-Skill `schema-aenderung`.
- **Datenänderungen per SQL (Chat oder Claude Code) sind erlaubt. Strukturänderungen nur in Claude Code mit Migrationsdatei.** Diese Regel steht in `CLAUDE.md` und im Wegweiser-Skill.

### 5.4 Push-Mitteilungen

Der Weg: Supabase-Zeitplan → Edge Function → Apple-Push-Dienst → iPhone (PWA auf dem Home-Bildschirm, iOS ≥ 16.4).

- **`kern.push_abos`:** Nutzer, Endpoint, Schlüssel (p256dh, auth), Gerätebezeichnung, erstellt. Eindeutig je Endpoint. RLS: jeder sieht und löscht nur seine eigenen.
- **`kern.mitteilungen`:** eine Warteschlange für alle Apps. Spalten: Empfänger, App, Titel, Text, Ziel-URL, `faellig_um`, `gesendet_um`, Fehler.
  - Apps tragen fällige Mitteilungen dort ein (direkt oder per Trigger aus ihren eigenen Tabellen).
  - Keine App spricht selbst mit dem Push-Dienst.
- **Zeitplan:** `pg_cron` jede Minute ruft über `pg_net` die Edge Function `send-push` auf.
  - Sie holt fällige, ungesendete Mitteilungen, sendet sie per Web Push (VAPID) an alle Abos des Empfängers und markiert sie als gesendet.
  - Abgelaufene Abos (HTTP 404/410) werden gelöscht.
- **Schlüssel:**
  - Der private VAPID-Schlüssel ist nur ein Secret der Edge Function.
  - Der öffentliche Schlüssel steht in `shared/config.js`.
  - Die Schlüssel erzeugt die Sitzung selbst (z. B. `npx web-push generate-vapid-keys`). Als VAPID-`subject` dient die Adresse der Seite (`https://seinengel885.github.io`), keine persönliche Mail-Adresse. *(Entscheidung des Entwurfs-Schreibers.)*
  - Wie `pg_cron` die Function aufruft und sich dabei ausweist, entscheidet der Builder. Kein geheimer Schlüssel darf ins Repo, nötigenfalls über Supabase Vault.
- **Client:**
  - `shared/js/push.js` meldet den Service Worker an, fragt die Erlaubnis nur nach einem Tipp auf einen Knopf ab (iOS verlangt das) und speichert das Abo.
  - Jede App hat einen eigenen Service Worker im App-Ordner, mit `scope` auf den Ordner. Er zeigt die Mitteilung und öffnet beim Antippen die Ziel-URL.
- **Abnahme:** Der Nutzer erhält auf seinem iPhone eine Test-Mitteilung der Vorlage-App. Das prüft er von Hand, im Container lässt es sich nicht testen.

### 5.5 Tests und Prüfungen

`npm run check` (schnell, Ziel < ~30 s, Ausgabe nur bei Fehlern knapp):

1. Biome (Lint + Format)
2. `tsc --noEmit` (checkJs)
3. Vitest-Unit-Tests: Logik-Module und DOM-Module mit happy-dom oder jsdom. Tests liegen neben dem Modul (`*.test.js`).
4. `pruefe-zeilen`, jscpd, `pruefe-migrationen`
5. `pruefe-privat`: Wortliste persönlicher Begriffe (Namen, Orte …)
   - Liegt lokal in einer **nicht eingecheckten** Datei. Pfad per Umgebungsvariable, Datei auf der `.gitignore`.
   - In CI kommt sie aus einem **GitHub-Secret**.
   - Fehlt die Liste lokal, gibt die Prüfung einen Hinweis aus und schlägt nicht fehl. In CI schlägt sie fehl, wenn das Secret fehlt.
   - Geprüft werden Dateien und die Commit-Nachrichten des Pushes.
   - Zusätzlich ein Muster-Check auf geheime Schlüssel (z. B. gitleaks oder einfache Regex für Service-Role-Keys und private Schlüssel).

`npm run e2e` (langsamer, vor jedem Push auf `main` und in CI):

- **Playwright** gegen einen lokalen HTTP-Server mit einem **Demo-Datenmodul**. Es hat dieselbe Schnittstelle wie das echte Datenmodul, mit erfundenen Beispieldaten und ohne Netz.
- Zwei Projekte: Desktop und iPhone-Viewport (WebKit, wenn im Container verfügbar, sonst Chromium mit iPhone-Emulation, und die Grenze wird benannt).

**Datenbank:** Es gibt keine lokale Datenbank. Abgesichert wird dreifach:
- statisch (`pruefe-migrationen`),
- nach dem Anwenden per MCP: Advisors plus eine kurze Rauchprobe als SQL im Skill `schema-aenderung`,
- SQL-Logik so knapp wie möglich halten.

**Datenstrukturen** (zusätzlich zu Kommentaren und RLS aus 5.3):
- `pruefe-migrationen` prüft statisch: Präfix-Regel, snake_case, Primärschlüssel, `timestamptz` statt `timestamp`, Fremdschlüssel mit ausdrücklichem `on delete`, Index auf jeder Fremdschlüssel-Spalte, Verlauf eingeschaltet. **`jsonb`-Spalten nur mit Begründung im Spaltenkommentar** (Kennwort `jsonb:`), damit das alte Dokument-Muster nicht zurückkommt.
- **Typen aus der Datenbank:** Nach jeder Migration erzeugt die Sitzung per MCP (`generate_typescript_types`) `shared/types/db.d.ts`. JS-Module und Demo-Daten sind per JSDoc darauf typisiert, sodass `tsc` falsche Spalten- oder Tabellennamen im Code und in den Testdaten findet.
- **Abgleich Repo ↔ Datenbank:** Der Skill `schema-aenderung` vergleicht `list_migrations` (MCP) mit `supabase/migrations/`. Jede angewendete Migration muss als Datei existieren und umgekehrt. Danach `get_advisors` (Sicherheit und Performance).
- Ein `PostToolUse`-Hook auf `mcp__Supabase__apply_migration` erinnert an Typen-Erzeugung, Abgleich und Advisors.
- Der Prüfer-Agent prüft beim Review zusätzlich die Normalisierung (keine Wiederholgruppen, keine abgeleiteten Werte ohne Grund).

**Edge Function:** Die Logik (fällige Mitteilungen auswählen, Abo-Fehler behandeln) liegt als reines Modul vor, das Vitest prüfen kann. Die Function selbst ist nur eine dünne Hülle.

**CI** (`.github/workflows/check.yml`): `npm ci`, `npm run check`, `npm run e2e` bei jedem Push und Pull Request.

### 5.6 Verbindlicher Ablauf (Superpowers) und Hook

In `CLAUDE.md` steht eine **Abstufung nach Größe** (vom Nutzer bestätigt):

| Größe | Vorgehen |
|---|---|
| Neue App, großes Feature, Architektur | `superpowers:brainstorming` → `superpowers:writing-plans` → `superpowers:subagent-driven-development` (TDD je Aufgabe; **Review je Meilenstein** statt je Aufgabe, um Token zu sparen) → `superpowers:verification-before-completion` |
| Normale Änderung | kurzer Plan im Gespräch, Test zuerst, `check` grün, am Ende Review (`/code-review` oder Prüfer-Agent) |
| Kleinkram (Text, Tippfehler, ein Wert) | direkt ändern, `check` grün |
| Fehler | immer `superpowers:systematic-debugging` |
| Immer | Hook und CI, ohne Ausnahme |

**Hook** in `.claude/settings.json`:

- Ein `Stop`-Hook führt `npm run check` aus, aber nur wenn sich Dateien geändert haben (`git status --porcelain` nicht leer).
- Ist die Prüfung rot, blockiert er das Beenden. Er meldet dann nur die Fehlerzeilen, gekürzt, um Token zu sparen.
- Ist sie grün, gibt er nichts aus.

### 5.7 Subagenten-Rollen (`.claude/agents/`)

| Datei | Modell | Aufgabe | Werkzeuge |
|---|---|---|---|
| `umsetzer.md` | sonnet | eine Plan-Aufgabe mit TDD umsetzen, Regeln aus CLAUDE.md beachten | alle zum Bearbeiten |
| `sucher.md` | haiku | Code und Doku durchsuchen, nur Fundstellen und Kurzfazit melden | nur lesen |
| `testlaeufer.md` | haiku | Prüfungen und Tests ausführen, nur Fehler knapp melden | Bash, lesen |
| `pruefer.md` | opus | Review gegen Entwurf, Plan und Regeln (Dubletten, Struktur, Privates) | nur lesen |

`CLAUDE.md` weist an, bei `subagent-driven-development` diese Rollen zu nutzen.

**Empfehlung für den Nutzer:** Hauptsitzung mit Opus beim Entwerfen neuer Apps oder Architektur, mit Sonnet (ggf. `/advisor`) bei Änderungen. Diese Empfehlung steht kurz in `docs/architektur.md`.

### 5.8 Wissen aus `artefakt-bau` ins Repo

- **Inhalt des Konto-Skills übernehmen:**
  - Grundregeln aus `SKILL.md`
  - `references/`: eingabe-ios, ios-viewport, aufklappen, nachfedern, listen-look, drag-drop, testen, artifact-db
  - Ziel ist `docs/wissen/` mit einer Übersicht `docs/wissen/README.md` („laden, wenn …“, wie die Tabelle im Skill).
- **Beim Übernehmen bereinigen, weil das Repo öffentlich ist:**
  - keine Personennamen (statt eines Namens „der Nutzer“)
  - keine persönlichen Bezüge
  - keine Artefakt-Links mit IDs
  - Herkunftsangaben wie „(ToDos, 27.11.2026)“ dürfen bleiben.
- **Was für PWAs anders ist** (z. B. Home-Bildschirm statt Claude-App), wird angemerkt. Inhaltlich wird sonst nichts umgeschrieben.
- **Quelle:** Eine Kopie des Skills (Stand 2026-12-04) liegt im privaten Repo `seinengel885/Verschiedenes`, Branch `claude/bold-archimedes-j3zdlx`, unter `uebergabe/artefakt-bau/`. Ist der Konto-Skill in der neuen Sitzung lesbar (`~/.claude/skills/…/artefakt-bau/`), gilt dieser als aktueller. **Die Kopie enthält Personennamen und gehört nicht ins öffentliche Repo**, nur der bereinigte Inhalt.
- **Danach** liefert die Sitzung dem Nutzer einen **Prompt für den Chat**, mit dem der Chat `artefakt-bau` zu einem Wegweiser umbaut:
  - gilt für alle Web-Apps und Artefakte auf iOS
  - drei bis fünf Kernregeln
  - „Apps und Artefakte werden nur in Claude Code gebaut; Daten dürfen auch im Chat per SQL geändert werden, Struktur nur in Claude Code“
  - Wissen unter `https://raw.githubusercontent.com/seinengel885/seinengel885.github.io/main/docs/wissen/…` lesen
  - Neues Wissen wird im Repo ergänzt, nicht im Skill.
- In `CLAUDE.md` steht: Vor Arbeit an der Oberfläche die passende Datei aus `docs/wissen/` lesen. Das ersetzt den bisherigen Verweis auf den Skill.

### 5.9 Vorlage-App `_vorlage/`

**Funktionen:**
- eine Liste von Einträgen mit Titel und optionaler Erinnerungszeit
- anlegen, bearbeiten, löschen, abhaken
- Live-Abgleich zwischen Geräten
- „Erinnerungen aktivieren“ (Push-Erlaubnis)
- „Test-Mitteilung in 1 Minute“

**Aufbau:**
- nutzt nur Bausteine aus `shared/`
- eigenes Schema mit einer Tabelle, Verlauf eingeschaltet
- Fälligkeit über `kern.mitteilungen`
- Unit- und E2E-Tests

**Einbindung:**
- Manifest und Icons wie bei bestehenden Apps
- `shared/version.js` und `footer.js`
- auf der Startseite verlinkt (Entscheidung des Nutzers)

Der Repo-Skill `neue-app` erzeugt eine neue App als Kopie davon und passt Namen, Präfix und Schema an.

### 5.10 `CLAUDE.md` neu ordnen

- Die Root-`CLAUDE.md` enthält nur:
  - Sprache, öffentliches Repo und keine persönlichen Daten
  - Ablauf (5.6), `npm run check`/`e2e`
  - Ordnerregeln, Code-Regeln (Kurzform von 5.2), DB-Regeln (Kurzform von 5.3)
  - Push-/Live-Gang-Regeln und version.js
  - Verweise auf `docs/wissen/`, `docs/architektur.md` und Repo-Skills
- Alles nur für den Einkaufsplaner Gültige zieht nach `einkaufsplaner/CLAUDE.md`, wird also nur geladen, wenn dort gearbeitet wird: Begriffe, Rezept-Regeln, Aufträge, kcal, Vorschau-Details.
- Inhaltlich geht nichts verloren.

## 6. Abnahme

- [ ] Vorschau (Artefakt mit Demo-Daten) zeigt die Vorlage-App, bevor gepusht wird.
- [ ] `npm run check` und `npm run e2e` grün, lokal und in GitHub Actions.
- [ ] Der Hook blockiert bei roter Prüfung und schweigt bei grüner.
- [ ] Vorlage-App live unter `…/_vorlage/`. Anmelden, Einträge, Live-Abgleich gehen; **Test-Mitteilung kommt auf dem iPhone an** (Nutzer bestätigt).
- [ ] Der Einkaufsplaner verhält sich unverändert. Rauchprobe per Playwright mit Demo-Backend vor und nach dem Umbau, insbesondere nach dem Aufteilen der `CLAUDE.md`.
- [ ] Neue Migrationen angewendet, Advisors ohne neue Warnungen, alle neuen Tabellen und Spalten kommentiert.
- [ ] `docs/wissen/` vollständig und bereinigt. Der Prompt für den Chat (Skill-Wegweiser) ist dem Nutzer übergeben.
- [ ] Nächtliche Sicherung läuft, erste Sicherung im Repo `backups`, Wiederherstellungsprobe bestanden.
- [ ] Root-`CLAUDE.md` deutlich kürzer als vorher (heute ~7 KB).
- [ ] Keine persönlichen Daten im Diff (`pruefe-privat` mit Wortliste vom Nutzer).

## 7. Reihenfolge (Vorschlag, Feinplanung im Plan)

1. Werkzeuge und Prüfungen: package.json, Biome, tsc, Vitest, Zeilen-/Dubletten-/Privat-Prüfung, Hook, CI, Agents. Der Altbestand steht auf der Ausnahmeliste.
2. `CLAUDE.md` aufteilen, `docs/wissen/` aus `artefakt-bau` übernehmen.
3. CSS-System und gemeinsame JS-Module.
4. Datenbank-Kern: Verlauf, Kommentar-Konvention, Präfix-Hook, Typen-Erzeugung.
5. Vorlage-App ohne Push, mit Tests.
6. Push: Tabellen, Edge Function, Zeitplan, Client, Service Worker. Danach Test auf dem iPhone.
7. Repo-Skills `neue-app` und `schema-aenderung`. Prompt für den Chat.
8. **Nächtliche Sicherung** (vom Nutzer gewünscht, zum Abschluss): GitHub Action im öffentlichen Repo oder besser im privaten Repo `seinengel885/backups` (dann bleiben Ablauf und Protokolle privat), die jede Nacht die **ganze** Datenbank sichert (z. B. `pg_dump` Schema + Daten, dazu die Fotos aus dem Speicher) und ins private Repo `backups` committet. Das bestehende `tools/backup.mjs` wird dabei abgelöst oder erweitert; der Builder entscheidet, was weniger Code ist. Zugangsdaten nur als GitHub-Secrets, die der Nutzer anlegt (die Sitzung sagt, welche). Eine Wiederherstellungsprobe (Dump lesbar, Tabellen vollständig) gehört dazu. Auf dem Laptop holt das Sicherungsskript des Nutzers das Repo `backups` als zweite Kopie.

## 8. Dem Builder überlassen

- Konkrete Liste und Gestaltung der CSS-Bausteine (Orientierung: Optik der bestehenden Apps, `docs/wissen/listen-look.md`).
- Wie die Supabase-JS-Bibliothek als ES-Modul eingebunden wird (vendorte ESM-Datei oder die bestehende UMD-Datei).
- Genaue Schwellen (Zeilen, jscpd), solange die Absicht aus 5.2 gewahrt bleibt.
- happy-dom oder jsdom, gitleaks oder eigene Regex, Deno-Test für die Edge Function ja oder nein.
- Wie `pg_cron` die Edge Function sicher aufruft.

## 9. Vom Nutzer zu liefern

- **Wortliste persönlicher Begriffe** für `pruefe-privat` (Entscheidung des Nutzers):
  - Sie liegt in einer Tabelle `kern_privat_begriffe` ohne RLS-Richtlinien, also nur per Admin/MCP lesbar und für die Apps unsichtbar.
  - Die Sitzung schreibt sie zu Beginn per MCP in die lokale, nicht eingecheckte Datei für `pruefe-privat`.
  - Die Begriffe nennt der Nutzer der Sitzung, wenn sie danach fragt.
  - Das GitHub-Secret legt der Nutzer selbst an; die Sitzung sagt ihm, wo und unter welchem Namen.
  - Bis dahin warnt die CI-Prüfung nur.
- **Abnahme der Test-Mitteilung auf dem iPhone.**
- **GitHub-Secrets für die nächtliche Sicherung** (Datenbank-Verbindung, Schreibrecht aufs Repo `backups`): legt der Nutzer an, die Sitzung nennt Namen und Ort.
- **„pushe“ als Freigabe für den Live-Gang**, wie bisher.
