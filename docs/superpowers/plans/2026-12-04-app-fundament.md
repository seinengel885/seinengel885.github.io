# App-Fundament – Umsetzungsplan

> **Status: erledigt** (2026-12-06, Version 28–32). Offen nur der erste Lauf der täglichen Sicherung im Repo `backups`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Werkzeuge, Regeln, CSS-/JS-Bausteine, DB-Kern mit Verlauf und Push, eine Vorlage-App und eine nächtliche Sicherung, sodass neue Apps klein, geprüft und ohne persönliche Daten entstehen.

**Architecture:** Kein Build. Native ES-Module in `shared/js/`, CSS-Tokens und Bausteine in `shared/css/`, JSDoc-Typen mit `tsc --noEmit`. Relationale Tabellen in `public` mit App-Präfix, gemeinsamer Kern `kern_*` (Verlauf, Push-Abos, Mitteilungen), Versand per `pg_cron` → Edge Function `send-push`. Prüfungen laufen über `npm run check`/`e2e` im Stop-Hook und in GitHub Actions.

**Tech Stack:** Node 22, Biome 2.6, TypeScript 7 (`checkJs`), Vitest 5 + happy-dom 21, jscpd 4, @playwright/test **1.63.0** (passt zum vorinstallierten Chromium), Supabase (Postgres 17, Realtime, Edge Functions/Deno, pg_cron, pg_net, Vault), web-push.

**Spec:** `docs/superpowers/specs/2026-12-04-app-fundament-design.md`

## Global Constraints

- Öffentliches Repo: keine Namen, Familienbezüge, Gewohnheiten, Orte, Adressen in Dateien, Kommentaren, Tests, Commit-Nachrichten. Testdaten erfunden („Probe-Person“).
- Sprache Deutsch (Code-Bezeichner, Kommentare, Oberfläche).
- Höchstens **300 Zeilen** je JS-/CSS-Datei in `shared/js`, `shared/css`, `_vorlage/`, `tools/pruefe-*`, `.claude/hooks`, `supabase/functions`. Altbestand nur über `tools/zeilen-ausnahmen.json`.
- HTML ohne Inline-JS und ohne Inline-CSS (neue Seiten). Einzige Ausnahme: keine.
- Farben, Abstände, Radien, Schriftgrößen außerhalb `shared/css/tokens.css` nur als `var(--…)`.
- Gemeinsame CSS-Klassen `.b-…`, Vorlage-Klassen `.vl-…`.
- Jede Tabelle: `id uuid primary key default gen_random_uuid()`, `erstellt_am timestamptz not null default now()`, `geaendert_am timestamptz not null default now()`, `geaendert_von uuid default auth.uid()`; RLS an mit `(select private.is_allowed())`; `comment on table` und `comment on column` für jede Spalte; Verlauf per `select kern_verlauf_an('public.<tabelle>');`. Protokolltabellen (Tabellenkommentar beginnt mit `Protokoll:`) brauchen nur `id`, `erstellt_am`.
- `jsonb`-Spalten nur mit Spaltenkommentar, der `jsonb:` enthält. `timestamptz` statt `timestamp`. Fremdschlüssel mit ausdrücklichem `on delete …` und Index.
- Präfix je App steht in `<ordner>/app.json` als `{"praefix": "vorlage_", "css": "vl-"}`.
- Kein geheimer Schlüssel im Repo; private VAPID-Schlüssel nur als Edge-Function-Secret.
- Edge-Function-Aufruf durch `pg_cron` weist sich mit einem Token aus Vault aus (`vault.decrypted_secrets`, Name `push_cron_token`).
- Supabase-JS: bestehende UMD-Datei `shared/vendor/supabase-js-2.117.3.js` als klassisches Script vor `main.js`; Module lesen `globalThis.supabase`. Gleicher `storageKey: "haus-auth"`, damit die Anmeldung zwischen Startseite und Apps gilt.
- Einkaufsplaner (`einkaufsplaner/`, `shared/backend.js`, `shared/demo-backend.js`, `tools/vorschau.mjs`) wird nicht inhaltlich geändert.
- Commits enden mit den Attribution-Zeilen der Sitzung. Arbeitsbranch `claude/bold-gauss-stx4qe` jederzeit pushen; `main` nur nach „pushe“, dann `shared/version.js` ergänzen.
- DB-Arbeit an `kern_*`, `docs`, `allowed_users`: der Präfix-Hook fragt; das ist gewollt.

## Review Focus

1. Leerer, nur aus Leerzeichen bestehender oder über 200 Zeichen langer Titel → Hinweis, kein Speichern (Task 13).
2. Erinnerungszeit in der Vergangenheit → Hinweis „liegt in der Vergangenheit“, kein Speichern (Task 13).
3. Doppeltes Tippen auf „Speichern“ → genau ein Eintrag (Task 14).
4. Safari ohne Home-Bildschirm (kein `PushManager`) → Knopf erklärt „Erst zum Home-Bildschirm hinzufügen“, kein Fehler (Task 18).
5. Abo abgelaufen (404/410) oder Empfänger ohne Abo → Abo gelöscht bzw. Mitteilung mit `fehler` als erledigt markiert; keine Wiederholung jede Minute (Task 17).

---

## Meilenstein 1 – Werkzeuge und Prüfungen

### Task 1: Migrationsdateien an DB-Nummern angleichen

**Files:** Rename in `supabase/migrations/`:
`20261101133500_…` → `20261101133507_…`, `20261101133700_…` → `20261101133557_…`, `20261106204423_…` → `20261106204416_…`, `20261106223751_…` → `20261106223747_…`, `20261106225740_…` → `20261106225734_…` (Namensteil gleich).

- [x] **Step 1:** `git mv` der fünf Dateien.
- [x] **Step 2:** Prüfen: `ls supabase/migrations | cut -c1-14` ergibt genau die Versionen aus `list_migrations` (MCP).
- [x] **Step 3:** Commit `Migrationsdateien tragen die Versionsnummern der Datenbank`.

### Task 2: package.json, Biome, tsc, Vitest

**Files:**
- Create: `package.json`, `biome.json`, `tsconfig.json`, `vitest.config.js`, `shared/types/global.d.ts`, `shared/js/dom.js`, `shared/js/dom.test.js`
- Modify: `.gitignore` (+ `.privat-wortliste.txt`, `test-results/`, `playwright-report/`)

**Interfaces:**
- Produces: Skripte `check`, `test`, `e2e`, `lint`, `typen`, `format`; `h(tag, attrs, ...kinder): HTMLElement`, `esc(text: unknown): string` aus `shared/js/dom.js`.

- [x] **Step 1:** `package.json` mit `"private": true`, `"type": "module"`, devDependencies `@biomejs/biome@2.6.10`, `typescript@7.0.2`, `vitest@5.1.2`, `happy-dom@21.0.4`, `jscpd@^4`, `@playwright/test@1.63.0`, `web-push@4.0.0`. Skripte:
  - `lint`: `biome check .`
  - `typen`: `tsc --noEmit -p .`
  - `test`: `vitest run --reporter=dot`
  - `check`: `node tools/check.mjs` (Task 5)
  - `e2e`: `playwright test --trace off`
  `npm install` ausführen, `package-lock.json` einchecken.
- [x] **Step 2:** `biome.json`: Formatter 2 Leerzeichen, Zeilenbreite 120, doppelte Anführungszeichen; `files.includes` nur `shared/js/**`, `shared/css/**`, `_vorlage/**`, `tools/pruefe-*.mjs`, `tools/check.mjs`, `tools/vorschau-app.mjs`, `tools/neue-app.mjs`, `.claude/hooks/**`, `supabase/functions/**`, `*.config.js`.
- [x] **Step 3:** `tsconfig.json`: `allowJs`, `checkJs`, `noEmit`, `strict`, `module`/`moduleResolution` `nodenext`, `target` `es2022`, `lib` `["es2023","dom","dom.iterable"]`, `include` wie Biome plus `shared/types/**`.
- [x] **Step 4:** `shared/types/global.d.ts`: `interface Window { BACKEND_CONFIG: { url: string; key: string; bucket: string; vapid?: string }; supabase: any; DEMO?: boolean }`.
- [x] **Step 5: Failing test** `shared/js/dom.test.js` (Umgebung happy-dom per `// @vitest-environment happy-dom`):
```js
test("h setzt Text sicher", () => {
  const el = h("p", { class: "b-x" }, "<b>x</b>");
  expect(el.innerHTML).toBe("&lt;b&gt;x&lt;/b&gt;");
  expect(el.className).toBe("b-x");
});
test("h hängt Kinder und Ereignisse an", () => {
  let n = 0; const b = h("button", { onclick: () => n++ }, h("span", {}, "a"));
  b.click(); expect(n).toBe(1); expect(b.querySelector("span")?.textContent).toBe("a");
});
test("esc maskiert", () => expect(esc('<a href="x">&')).toBe("&lt;a href=&quot;x&quot;&gt;&amp;"));
```
- [x] **Step 6:** `npx vitest run shared/js/dom.test.js` → FAIL (Modul fehlt).
- [x] **Step 7:** `shared/js/dom.js` umsetzen: `on…`-Attribute als Listener, `class`, sonst `setAttribute`; Strings als Textknoten; `null`/`false` überspringen.
- [x] **Step 8:** `npm run lint && npm run typen && npm test` → grün.
- [x] **Step 9:** Commit.

### Task 3: Zeilen-, CSS-, Dubletten- und Migrationsprüfung

**Files:**
- Create: `tools/pruefe-zeilen.mjs`, `tools/zeilen-ausnahmen.json`, `tools/pruefe-css.mjs`, `tools/pruefe-migrationen.mjs`, `.jscpd.json`, Tests `tools/pruefe-zeilen.test.js`, `tools/pruefe-css.test.js`, `tools/pruefe-migrationen.test.js`

**Interfaces:**
- Produces: Jede Prüfung exportiert eine reine Funktion und läuft als Skript (Exit 1 bei Fund, Ausgabe nur Fundzeilen `pfad:zeile Meldung`):
  - `pruefeZeilen(dateien: {pfad:string, zeilen:number}[], ausnahmen: Record<string,number>, grenze=300): string[]`
  - `pruefeCss(pfad: string, text: string): string[]`
  - `pruefeMigration(pfad: string, sql: string): string[]` – nur für Migrationen ab Version `20261204000000`.
  - `pruefeHtml(pfad: string, text: string): string[]` (in `pruefe-css.mjs`) – in App-Ordnern mit `app.json` und `shared/`: `<script>` ohne `src`, `<style>`, `style=` → Meldung „Inline-JS/CSS“.

- [x] **Step 1: Failing tests** (je Datei, Kernfälle):
```js
// zeilen
expect(pruefeZeilen([{pfad:"shared/js/a.js",zeilen:301}],{})).toEqual(["shared/js/a.js:301 mehr als 300 Zeilen"]);
expect(pruefeZeilen([{pfad:"shared/backend.js",zeilen:400}],{"shared/backend.js":410})).toEqual([]);
expect(pruefeZeilen([{pfad:"shared/backend.js",zeilen:420}],{"shared/backend.js":410})[0]).toMatch(/gewachsen/);
// css
expect(pruefeCss("shared/css/bausteine/knopf.css",".b-knopf{color:#fff}")[0]).toMatch(/Farbe/);
expect(pruefeCss("shared/css/bausteine/knopf.css",".b-knopf{padding:12px}")[0]).toMatch(/Wert/);
expect(pruefeCss("shared/css/bausteine/knopf.css",".b-knopf{border:1px solid var(--linie);padding:0}")).toEqual([]);
expect(pruefeCss("shared/css/tokens.css",":root{--akzent:#2f7a4a}")).toEqual([]);
expect(pruefeCss("shared/css/bausteine/knopf.css","@media (min-width:600px){.b-knopf{gap:var(--abst-2)}}")).toEqual([]);
expect(pruefeCss("_vorlage/app.css",".knopf{}")[0]).toMatch(/Präfix/);
expect(pruefeHtml("_vorlage/index.html","<script>alert(1)</script>")[0]).toMatch(/Inline/);
expect(pruefeHtml("_vorlage/index.html",'<p style="color:red">')[0]).toMatch(/Inline/);
expect(pruefeHtml("_vorlage/index.html",'<script type="module" src="main.js"></script>')).toEqual([]);
// migrationen
const gut = `create table public.vorlage_x (id uuid primary key default gen_random_uuid(), erstellt_am timestamptz not null default now(), geaendert_am timestamptz not null default now(), geaendert_von uuid default auth.uid(), titel text not null);
alter table public.vorlage_x enable row level security;
create policy "erlaubt" on public.vorlage_x for all to authenticated using ((select private.is_allowed())) with check ((select private.is_allowed()));
comment on table public.vorlage_x is 'x'; comment on column public.vorlage_x.id is 'x'; … (alle Spalten)
select kern_verlauf_an('public.vorlage_x');`;
expect(pruefeMigration("supabase/migrations/20261205000000_a.sql", gut)).toEqual([]);
// je eine Verletzung → genau eine passende Meldung:
// fehlender Spaltenkommentar, fehlende Richtlinie (außer Tabellenkommentar enthält "ohne Richtlinie:"), timestamp ohne tz, jsonb ohne "jsonb:", FK ohne on delete, FK ohne Index,
// fehlendes enable row level security, fehlender kern_verlauf_an, Tabelle ohne Präfix aus einer app.json oder "kern_",
// Bezeichner nicht snake_case.
```
- [x] **Step 2:** Tests laufen lassen → FAIL.
- [x] **Step 3:** Umsetzen. CSS-Regeln: außerhalb `tokens.css` keine `#hex`, `rgb(`, `hsl(`, keine Zahl mit `px|rem|em` außer `0` und `1px`; Zeilen innerhalb `@media (…)`-Kopf ausgenommen; Klassen in App-CSS müssen mit dem `css`-Präfix aus `app.json` beginnen, in `shared/css/bausteine/` mit `b-`. Migrationsprüfung: einfache Regex über `create table`-Blöcke; erlaubte Präfixe = `kern_` + alle `praefix` aus `*/app.json`.
- [x] **Step 4:** `tools/zeilen-ausnahmen.json` mit aktuellem Stand: `einkaufsplaner/*.js|css` (Inline-JS zählt nicht, nur Dateien), `shared/backend.js`, `shared/demo-backend.js`, `tools/vorschau.mjs`, `tools/backup.mjs` mit ihrer heutigen Zeilenzahl. `shared/vendor/**` ist ganz ausgenommen.
- [x] **Step 5:** `.jscpd.json`: `minLines: 10`, `minTokens: 60`, `threshold: 0`, Pfade wie Biome, `reporters: ["consoleFull"]`, `silent: true`.
- [x] **Step 6:** Tests grün; jede Prüfung als Skript gegen das Repo → keine Meldung.
- [x] **Step 7:** Commit.

### Task 4: Persönliche-Daten- und Schlüssel-Prüfung

**Files:** Create `tools/pruefe-privat.mjs`, `tools/pruefe-privat.test.js`

**Interfaces:**
- Produces: `pruefeText(quelle: string, text: string, begriffe: string[]): string[]`, `ladeBegriffe(env): {begriffe: string[], fehlt: boolean}`. Skript: prüft `git ls-files` (ohne `shared/vendor/**`, Binärdateien, `package-lock.json`) und die Commit-Nachrichten `${PRIVAT_BASIS:-origin/main}..HEAD`.

- [x] **Step 1: Failing tests:**
```js
expect(pruefeText("a.js:1","Hallo Erika",["erika"])).toEqual(["a.js:1 persönlicher Begriff „erika“"]);
expect(pruefeText("a.js:1","Amerikaner",["erika"])).toEqual([]);           // nur ganze Wörter
expect(pruefeText("a.js:1","sb_"+"secret_abcdefghijklmnop1234",[])[0]).toMatch(/Schlüssel/);
expect(pruefeText("a.js:1","-----BEGIN "+"PRIVATE KEY-----",[])[0]).toMatch(/Schlüssel/);
expect(pruefeText("a.js:1","ey"+"JhbGciOiJIUzI1NiJ9."+"ey"+"Jyb2xlIjoic2VydmljZV9yb2xlIn0.x",[])[0]).toMatch(/Schlüssel/);
expect(ladeBegriffe({}).fehlt).toBe(true);
```
(Die Testbegriffe sind erfunden.) Wortgrenzen Unicode-fähig (`(?<![\p{L}\p{N}])…(?![\p{L}\p{N}])`, Flag `iu`).
- [x] **Step 2:** FAIL bestätigen, umsetzen, grün.
- [x] **Step 3:** Verhalten ohne Liste: Datei aus `PRIVAT_WORTLISTE` (Standard `.privat-wortliste.txt`, eine Zeile je Begriff, `#` Kommentar). Fehlt sie: lokal Hinweis auf stderr, Exit 0; mit `CI=true` Exit 1 „Secret PRIVAT_WORTLISTE fehlt“.
- [x] **Step 4:** Controller fragt den Nutzer nach der Wortliste (siehe Task 12 für die Tabelle). Bis dahin lokale Datei nicht anlegen. Mit Liste: Skript gegen das Repo laufen lassen; Funde im Altbestand dem Nutzer melden, nicht eigenmächtig umschreiben.
- [x] **Step 5:** Commit.

### Task 5: `npm run check`, Stop-Hook, CI, Agenten

**Files:**
- Create: `tools/check.mjs`, `.claude/hooks/check-bei-stop.sh`, `.claude/hooks/sql-praefix.mjs`, `.claude/hooks/sql-praefix.test.js`, `.claude/hooks/nach-migration.sh`, `.github/workflows/check.yml`, `.claude/agents/umsetzer.md`, `sucher.md`, `testlaeufer.md`, `pruefer.md`
- Modify: `.claude/settings.json` (bestehende `permissions` behalten)

**Interfaces:**
- Produces: `entscheideSql(sql: string, erlaubtePraefixe: string[]): {frage: boolean, grund: string}` aus `sql-praefix.mjs`.

- [x] **Step 1:** `tools/check.mjs` führt nacheinander aus (Abbruch nach dem ersten roten Schritt, nur dessen Ausgabe, höchstens 40 Zeilen): `biome check .` → `tsc --noEmit -p .` → `vitest run --reporter=dot` → `pruefe-zeilen` → `pruefe-css` → `jscpd` → `pruefe-migrationen` → `pruefe-privat`. Bei Grün eine Zeile `check grün (Ns)`. Ziel < 30 s; Laufzeit messen und melden.
- [x] **Step 2: Failing tests** `sql-praefix.test.js`:
```js
const P = ["vorlage_"];
expect(entscheideSql("select * from public.docs", P).frage).toBe(false);
expect(entscheideSql("insert into public.vorlage_eintraege (titel) values ('a')", P).frage).toBe(false);
expect(entscheideSql("update public.docs set data='{}' where id='x'", P).frage).toBe(true);
expect(entscheideSql("create table public.kern_x (id uuid)", P).frage).toBe(true);
expect(entscheideSql("drop table public.vorlage_eintraege", P).grund).toMatch(/löscht endgültig/);
expect(entscheideSql("alter table public.vorlage_e drop column titel", P).grund).toMatch(/löscht endgültig/);
expect(entscheideSql("truncate public.vorlage_e", P).frage).toBe(true);
expect(entscheideSql("delete from public.vorlage_e", P).frage).toBe(true);           // ohne where
expect(entscheideSql("delete from public.vorlage_e where id = '1'", P).frage).toBe(false);
expect(entscheideSql("insert into vorlage_e (titel) values ('a')", []).frage).toBe(true); // kein Präfix aktiv
```
- [x] **Step 3:** Umsetzen. Zielobjekte aus `insert into|update|delete from|alter table|create table( if not exists)?|drop table|truncate( table)?|comment on (table|column)|create (or replace )?function|create trigger … on|create policy … on`, Schema `public.` optional. Der Hook liest stdin (`tool_input.query`), ermittelt die erlaubten Präfixe aus `app.json` der App-Ordner, die in `git diff --name-only origin/main...HEAD` oder `git status --porcelain` vorkommen, und gibt bei `frage` aus:
  `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"<grund>"}}`. Sonst keine Ausgabe, Exit 0.
- [x] **Step 4:** `check-bei-stop.sh`: `git status --porcelain` leer → Exit 0 ohne Ausgabe. Sonst `npm run -s check`; rot → letzte 40 Zeilen auf stderr, Exit 2. Zähler in `$TMPDIR/check-stop-<sitzung>`: nach 3 Blockaden in Folge Exit 0 mit stderr-Hinweis „check weiter rot – dem Nutzer melden“; grün setzt den Zähler zurück.
- [x] **Step 5:** `nach-migration.sh` (PostToolUse auf `mcp__Supabase__apply_migration`): gibt eine Zeile aus: „Jetzt: Datei unter supabase/migrations ablegen, generate_typescript_types → shared/types/db.d.ts, list_migrations abgleichen, get_advisors (security, performance).“
- [x] **Step 6:** `.claude/settings.json`: Hooks `Stop` → `check-bei-stop.sh`; `PreToolUse` Matcher `mcp__Supabase__apply_migration|mcp__Supabase__execute_sql` → `node .claude/hooks/sql-praefix.mjs`; `PostToolUse` Matcher `mcp__Supabase__apply_migration` → `nach-migration.sh`.
- [x] **Step 7:** Hook von Hand prüfen: Datei ändern, Biome-Fehler einbauen, Hook-Skript mit `echo '{}' | …` aufrufen → Exit 2 mit Fehlerzeile; Fehler entfernen → Exit 0, keine Ausgabe.
- [x] **Step 8:** `.github/workflows/check.yml`: bei `push` und `pull_request`; `actions/checkout@v4` mit `fetch-depth: 0`, `actions/setup-node@v4` (22, Cache npm), `npm ci`, Wortliste aus `secrets.PRIVAT_WORTLISTE` nach `.privat-wortliste.txt`, `PRIVAT_BASIS: ${{ github.event.before }}` (bei Nullwert `origin/main~20`), `npx playwright install --with-deps chromium`, `npm run check`, `npm run e2e`.
- [x] **Step 9:** Agenten-Dateien mit Frontmatter `name`, `description`, `model`, `tools`:
  - `umsetzer` – `sonnet`, Read/Edit/Write/Bash/Grep/Glob; „eine Plan-Aufgabe mit TDD, CLAUDE.md-Regeln, am Ende `npm run check`, Commit“.
  - `sucher` – `haiku`, Read/Grep/Glob; „nur Fundstellen `pfad:zeile` + Kurzfazit, max. 15 Zeilen“.
  - `testlaeufer` – `haiku`, Bash/Read/Grep/Glob; „führt den genannten Befehl aus, meldet nur Fehlerzeilen“.
  - `pruefer` – `opus`, Read/Grep/Glob/Bash (nur lesende Befehle); „Review gegen Spec, Plan, CLAUDE.md: Dubletten, Struktur, Privates, Normalisierung; Ergebnis als Liste kritisch/wichtig/klein“.
- [x] **Step 10: Einkaufsplaner-Rauchprobe** (Stand vor dem Umbau festhalten): `playwright.config.js` anlegen – `webServer` `python3 -m http.server 4173` im Repo-Wurzelordner, `baseURL http://localhost:4173`, `testMatch: '**/*.spec.js'`, Projekte `desktop` (Chromium) und `iphone` (`devices['iPhone 15']`, `browserName: 'chromium'`; Kommentar: kein WebKit im Container). `globalSetup` baut `node tools/vorschau.mjs einkaufsplaner einkaufsplan test-results/vorschau-ep`. `einkaufsplaner/e2e/rauchprobe.spec.js` öffnet `/test-results/vorschau-ep/`, erwartet „Paprika“ in der Einkaufsliste, legt „Testbrot“ an und findet es, keine Konsolenfehler. `npm run e2e` grün.
- [x] **Step 11:** `npm run check` grün; Commit; Arbeitsbranch pushen.

**🔎 Meilenstein-Review 1** (pruefer): Tasks 1–5.

## Meilenstein 2 – CLAUDE.md und Wissen

### Task 6: `docs/wissen/` aus artefakt-bau

**Files:** Create `docs/wissen/README.md`, `grundregeln.md`, `eingabe-ios.md`, `ios-viewport.md`, `aufklappen.md`, `nachfedern.md`, `listen-look.md`, `drag-drop.md`, `testen.md`, `artifact-db.md`

- [x] **Step 1:** Quelle: `~/.claude/skills/synced/*/artefakt-bau/` (identisch mit der Übergabe-Kopie). Inhalt übernehmen, Grundregeln aus `SKILL.md` nach `grundregeln.md`, Ladetabelle nach `README.md`.
- [x] **Step 2:** Bereinigen: Personennamen → „der Nutzer“, keine persönlichen Bezüge, keine Artefakt-Links/IDs. Herkunft „(ToDos, 27.11.2026)“ bleibt. PWA-Unterschiede als „**PWA:** …“-Absatz anmerken (Home-Bildschirm statt Claude-App, kein Artefakt-Gerüst).
- [x] **Step 3:** Prüfen: `grep -riE "claude.ai/(code/)?artifact/" docs/wissen` leer; `node tools/pruefe-privat.mjs` grün (mit Wortliste, sobald vorhanden); Namensliste aus der Kopie (`grep` der Großwörter im Original) gegengeprüft.
- [x] **Step 4:** Commit.

### Task 7: CLAUDE.md aufteilen, Architektur-Übersicht

**Files:** Modify `CLAUDE.md`, `README.md`; Create `einkaufsplaner/CLAUDE.md`, `docs/architektur.md`

- [x] **Step 1:** Einkaufsplaner-Inhalte (Vorschau-Befehl mit Ordnern und Artefakt-Link, Rezept-Regeln, Aufträge, kcal, Begriffe, `app='einkaufsplan'`, Scroll-/Tastatur-Hinweise soweit nur dort) nach `einkaufsplaner/CLAUDE.md`, wörtlich.
- [x] **Step 2:** Root-`CLAUDE.md` (< 80 Zeilen) nach Spec 5.10: Sprache/öffentlich, Ablauf-Tabelle (5.6) mit Rollen aus `.claude/agents/`, `npm run check`/`e2e`, Code-Regeln kurz, DB-Regeln kurz (Präfix aus `app.json`, Löschregel im Klartext, Daten per SQL ja / Struktur nur mit Migration), Live-Gang + `version.js`, Vorschau-Ablauf allgemein, Verweise `docs/wissen/README.md`, `docs/architektur.md`, Skills `neue-app`, `schema-aenderung`. Verweis auf Skill `artefakt-bau` ersetzt durch „passende Datei aus `docs/wissen/` lesen“.
- [x] **Step 3:** Vollständigkeit: jede Regelzeile der alten Datei steht in einer der beiden neuen (Liste im Commit-Text als „alt → neu“ abgehakt, ohne persönliche Inhalte).
- [x] **Step 4:** `docs/architektur.md`: Module, Datenfluss (UI → `quelle.js` → Tabelle/Demo), Push-Weg, Modellempfehlung (Opus beim Entwerfen, Sonnet bei Änderungen).
- [x] **Step 5:** `wc -c CLAUDE.md` deutlich unter 7247; Commit.

**🔎 Meilenstein-Review 2.**

## Meilenstein 3 – CSS-System und gemeinsame Module

### Task 8: Tokens, Basis, Bausteine

**Files:** Create `shared/css/tokens.css`, `basis.css`, `alle.css` (nur `@import`s), `bausteine/knopf.css`, `karte.css`, `liste.css`, `feld.css`, `chip.css`, `sheet.css`, `toast.css`, `kopf.css`, `shared/css/muster.html` (Musterseite, nur für Tests/Vorschau), `shared/css/muster.spec.js`

- [x] **Step 1:** `tokens.css`: Farben `--grund --flaeche --tinte --leise --linie --akzent --fehler --auf-akzent` (Werte der Startseite, hell/dunkel nach dem Muster `@media (prefers-color-scheme: dark){:root:not([data-theme="light"])…}` + `:root[data-theme="dark"]`), Abstände `--abst-1…6` (4/8/12/16/24/32 px), Radien `--rad-s/m/l` (8/12/16), Schrift `--schrift`, Größen `--gr-s/m/l/xl` (.85/1/1.2/1.6 rem; Felder immer 16px über `--gr-feld: 16px`), `--schatten`.
- [x] **Step 2:** Bausteine nach `docs/wissen/listen-look.md` und `eingabe-ios.md` (Feld: 16px, ohne Rahmen beim Bearbeiten, keine Größenänderung). `basis.css`: Reset, `body` mit safe-area-Abständen.
- [x] **Step 3: Failing e2e** `muster.spec.js`: lädt `/shared/css/muster.html`; erwartet für `.b-knopf` `background-color` = berechneter Wert von `--akzent`; Feld `font-size` = `16px`; im Dunkelmodus (`colorScheme: 'dark'`) andere `--grund` als hell; keine Konsolenfehler.
- [x] **Step 4:** `npm run e2e` grün (inkl. Rauchprobe), `npm run check` grün (CSS-Prüfung!). Commit.

### Task 9: Datenquelle: Supabase-Client, Tabelle, Demo, Anmeldung

**Files:** Create `shared/js/supabase.js`, `tabelle.js`, `demo-tabelle.js`, `demo-tabelle.test.js`, `anmeldung.js`, `quelle.js`, `quelle.test.js`, `demo-an.js`

**Interfaces:**
- Produces:
  - `client(): any` – Singleton `globalThis.supabase.createClient(cfg.url, cfg.key, {auth:{flowType:"pkce", persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, storageKey:"haus-auth"}})`.
  - `@typedef Tabelle` = `{ liste(): Promise<Zeile[]>, abo(cb: (z: Zeile[]) => void): () => void, anlegen(w: object): Promise<Zeile>, aendern(id: string, w: object): Promise<Zeile>, loeschen(id: string): Promise<void> }`, `Zeile` hat mindestens `id`, `erstellt_am`.
  - `tabelle(name: string, opt?: {sortierung?: string}): Tabelle` (Supabase; `abo` hört `postgres_changes` auf `public.<name>` und liefert danach `liste()` neu; lädt auch bei `visibilitychange` → sichtbar neu).
  - `demoTabelle(name: string, start: Zeile[]): Tabelle` (im Speicher, `localStorage`-Schlüssel `demo-<name>` in try/catch).
  - `anmelden(): Promise<{id: string, email: string, name: string}>` (E-Mail-Code wie `shared/backend.js`, Name aus `allowed_users`, UI aus `.b-`-Bausteinen), `abmelden(): Promise<void>`.
  - `oeffneQuelle(demoDaten: Record<string, Zeile[]>): {demo: boolean, anmelden, tabelle: (name: string) => Tabelle, mitteilen: (m: {titel: string, text: string, ziel_url: string, faellig_um: string}) => Promise<void>}`; Demo, wenn `globalThis.DEMO === true` oder `location.search` `demo` enthält. `mitteilen` schreibt in `kern_mitteilungen` (Demo: no-op).
  - `demo-an.js` (klassisches Script): `window.DEMO = true`.

- [x] **Step 1: Failing tests** `demo-tabelle.test.js`: `anlegen` vergibt `id` und `erstellt_am`, `abo` ruft Rückruf sofort und nach jeder Änderung, `loeschen` entfernt, Rückgabe von `abo` beendet Rückrufe, kaputter `localStorage` (Getter wirft) → läuft trotzdem.
- [x] **Step 2:** `quelle.test.js`: mit `globalThis.DEMO = true` → `demo === true`, `anmelden()` liefert `{name: "Probe-Person"}`, `tabelle("x")` liefert Demo-Startdaten.
- [x] **Step 3:** FAIL bestätigen, umsetzen, grün. `supabase.js`/`tabelle.js`/`anmeldung.js` haben keine Unit-Tests gegen das Netz; ihr Weg wird in Task 15 (Vorschau mit Demo) und Task 19 (live) geprüft.
- [x] **Step 4:** `npm run check` grün; Commit.

### Task 10: UI-Helfer Sheet und Toast

**Files:** Create `shared/js/sheet.js`, `sheet.test.js`, `toast.js`, `toast.test.js`

**Interfaces:**
- Produces: `oeffneSheet(inhalt: HTMLElement, opt?: {titel?: string}): {schliessen(): void}` (`.b-sheet`, schließt per Esc und Tipp auf den Hintergrund, Fokus zurück auf vorheriges Element, kein `preventScroll`); `toast(text: string, dauerMs = 3000): void` (`.b-toast`, `role="status"`).

- [x] **Step 1: Failing tests:** Esc schließt Sheet und entfernt es aus dem DOM; Fokus kehrt zurück; zwei Toasts hintereinander → nur der neueste sichtbar; nach `dauerMs` (fake timers) entfernt.
- [x] **Step 2:** FAIL, umsetzen, grün, `npm run check`, Commit.

**🔎 Meilenstein-Review 3.**

## Meilenstein 4 – Datenbank-Kern

### Task 11: Verlauf und Standard-Trigger

**Files:** Create `supabase/migrations/<version>_kern_verlauf.sql`, `shared/types/db.d.ts`

**Interfaces:**
- Produces (SQL): Tabelle `public.kern_verlauf` (Protokoll: `id`, `erstellt_am`, `tabelle text`, `zeilen_id uuid`, `alt jsonb` mit Kommentar `jsonb: alter Zeilenstand, je Tabelle verschieden`, `vorgang text check (vorgang in ('update','delete'))`, `person uuid`), Index `(tabelle, zeilen_id, erstellt_am desc)`; RLS: Lesen für `private.is_allowed()`, kein Schreiben für Clients. Funktionen (alle `security definer`, `set search_path = ''`, `execute` nur für `postgres`): `kern_verlauf_merken()` (Trigger before update/delete: alten Stand schreiben; bei update `geaendert_am = now()`, `geaendert_von = auth.uid()`; unveränderte Zeile → nichts), `kern_verlauf_an(t regclass)` (legt Trigger `<tabelle>_verlauf` an).

- [x] **Step 1:** Migration schreiben; `node tools/pruefe-migrationen.mjs` grün.
- [x] **Step 2:** `apply_migration` (Hook fragt den Nutzer – `kern_`).
- [x] **Step 3: Rauchprobe** per `execute_sql` in einer Transaktion mit `rollback`: Probetabelle `kern_probe` anlegen, `kern_verlauf_an`, Zeile einfügen/ändern/löschen → `kern_verlauf` hat 2 Zeilen mit `vorgang` `update`, `delete`; `geaendert_am` hat sich bewegt.
- [x] **Step 4:** `get_advisors` security + performance: keine neuen Warnungen. `generate_typescript_types` → `shared/types/db.d.ts`. `list_migrations` ↔ Dateien abgleichen.
- [x] **Step 5:** Commit.

### Task 12: Wortliste in der Datenbank

**Files:** Create `supabase/migrations/<version>_kern_privat_begriffe.sql`

- [x] **Step 1:** Tabelle `kern_privat_begriffe` (Pflichtspalten + `begriff text not null unique check (begriff = lower(begriff))`), RLS an, **keine** Richtlinie (Tabellenkommentar sagt das), Verlauf an. Der Tabellenkommentar enthält `ohne Richtlinie:` (siehe Task 3).
- [x] **Step 2:** Anwenden, Advisors (erwartet: Hinweis „RLS ohne Policy“ als bewusst, dem Nutzer nennen).
- [x] **Step 3:** Begriffe vom Nutzer per `execute_sql` einfügen; per SQL in `.privat-wortliste.txt` schreiben; `node tools/pruefe-privat.mjs` laufen lassen; dem Nutzer Secret nennen: **Repo → Settings → Secrets and variables → Actions → New repository secret, Name `PRIVAT_WORTLISTE`, Wert: eine Zeile je Begriff**.
- [x] **Step 4:** Commit (nur Migration).

**🔎 Meilenstein-Review 4.**

## Meilenstein 5 – Vorlage-App ohne Push

### Task 13: Schema und Logik der Einträge

**Files:** Create `_vorlage/app.json` (`{"name":"Vorlage","praefix":"vorlage_","css":"vl-"}`), `supabase/migrations/<version>_vorlage_eintraege.sql`, `_vorlage/eintrag-logik.js`, `_vorlage/eintrag-logik.test.js`

**Interfaces:**
- Produces: Tabelle `vorlage_eintraege` (Pflichtspalten, `titel text not null check (char_length(btrim(titel)) between 1 and 200)`, `erledigt boolean not null default false`, `erinnerung_um timestamptz`), Realtime-Publikation, Verlauf an.
  `pruefeEintrag(w: {titel: string, erinnerung_um?: string|null}, jetzt: Date): string|null` (Fehlermeldung oder null), `sortiere(z: Zeile[]): Zeile[]` (offen vor erledigt, dann `erinnerung_um` aufsteigend, ohne Zeit zuletzt, dann `erstellt_am`), `zeitText(iso: string, jetzt: Date): string` („heute 14:30“, „morgen 08:00“, sonst „Fr 06.12. 09:00“, Zeitzone Europe/Berlin).
- [x] **Step 1: Failing tests:**
```js
const jetzt = new Date("2026-12-04T10:00:00+01:00");
expect(pruefeEintrag({titel:"   "}, jetzt)).toBe("Bitte einen Titel eingeben.");
expect(pruefeEintrag({titel:"x".repeat(201)}, jetzt)).toBe("Der Titel ist zu lang (höchstens 200 Zeichen).");
expect(pruefeEintrag({titel:"a", erinnerung_um:"2026-12-04T09:59:00+01:00"}, jetzt)).toBe("Die Erinnerung liegt in der Vergangenheit.");
expect(pruefeEintrag({titel:"a", erinnerung_um:null}, jetzt)).toBeNull();
expect(sortiere([{id:"1",erledigt:true},{id:"2",erledigt:false,erinnerung_um:null},{id:"3",erledigt:false,erinnerung_um:"2026-12-05T08:00:00Z"}]).map(z=>z.id)).toEqual(["3","2","1"]);
expect(zeitText("2026-12-04T13:30:00Z", jetzt)).toBe("heute 14:30");
expect(zeitText("2026-12-05T07:00:00Z", jetzt)).toBe("morgen 08:00");
```
- [x] **Step 2:** FAIL, umsetzen, grün.
- [x] **Step 3:** Migration schreiben, prüfen, anwenden (Hook erlaubt `vorlage_`, da `_vorlage/` geändert), Rauchprobe (Insert mit leerem Titel scheitert am Check), Advisors, Typen, Abgleich.
- [x] **Step 4:** Commit.

### Task 14: Oberfläche der Vorlage

**Files:** Create `_vorlage/index.html`, `main.js`, `liste.js`, `liste.test.js`, `formular.js`, `formular.test.js`, `demo-daten.js`, `app.css`, `manifest.webmanifest`, `icons/icon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`
Modify: `index.html` (Startseite: Karte „Vorlage“ mit `_vorlage/icons/icon-192.png`, Untertitel „Muster für neue Apps“)

**Interfaces:**
- Consumes: `oeffneQuelle`, `h`, `oeffneSheet`, `toast`, `pruefeEintrag`, `sortiere`, `zeitText`.
- Produces: `zeigeListe(ziel: HTMLElement, zeilen: Zeile[], aktionen: {abhaken(id, wert), bearbeiten(zeile)}): void`; `bearbeite(zeile: Zeile|null, speichern: (w) => Promise<void>, loeschen?: () => Promise<void>): void` (Sheet mit Titel, `datetime-local`, Speichern sperrt sich bis zum Ende des Speicherns).
- [x] **Step 1: Failing tests** (happy-dom):
  - `liste.test.js`: Titel mit `<img onerror>` erscheint als Text; erledigte Einträge haben `.vl-erledigt`; Tipp auf Haken ruft `abhaken(id, true)`; leere Liste zeigt „Noch nichts eingetragen.“
  - `formular.test.js`: leerer Titel → Meldung im Sheet, `speichern` nicht aufgerufen; **zwei schnelle Klicks auf Speichern → `speichern` genau einmal**; Erfolg schließt das Sheet.
- [x] **Step 2:** FAIL, umsetzen, grün. `demo-daten.js` ist per JSDoc auf `import('../shared/types/db').Database['public']['Tables']['vorlage_eintraege']['Row'][]` typisiert, damit `tsc` falsche Spaltennamen findet.
- [x] **Step 3:** `index.html`: nur `<link>` auf `../shared/css/alle.css` und `app.css`, `<script src="../shared/vendor/supabase-js-2.117.3.js">`, `../shared/config.js`, `../shared/version.js`, `../shared/footer.js`, `<script type="module" src="main.js">`. Kopf mit Zurück-Pfeil zur Startseite. Manifest `start_url`/`scope` `./`, Farben aus Tokens.
- [x] **Step 4:** Icons: aus `icon.svg` mit Playwright in 180/192/512 px rendern (Skript im Scratchpad, nicht im Repo).
- [x] **Step 5:** `npm run check` grün; Commit.

### Task 15: E2E, Einkaufsplaner-Rauchprobe, Vorschau

**Files:** Create `_vorlage/e2e/vorlage.spec.js`, `tools/vorschau-app.mjs`

**Interfaces:**
- Produces: `node tools/vorschau-app.mjs <ordner> <ziel>` → kopiert `<ordner>` nach `<ziel>`, `shared/{css,js,vendor,config.js,version.js,footer.js}` nach `<ziel>/shared`, ersetzt `../shared/` durch `shared/`, fügt vor `main.js` `<script src="shared/js/demo-an.js"></script>` ein, gibt die Dateiliste (JSON) aus.
- [x] **Step 1:** Einkaufsplaner-Rauchprobe (aus Task 5) unverändert grün.
- [x] **Step 2: Vorlage-E2E** gegen `/_vorlage/?demo`: anlegen → erscheint; abhaken → `.vl-erledigt`; bearbeiten; löschen; leerer Titel → Meldung; iPhone-Projekt: Feld `font-size` 16px, Sheet über der Tastaturhöhe nicht nötig (Grenze benennen); Startseite enthält Link `_vorlage/`.
- [x] **Step 3:** `npm run e2e` grün in beiden Projekten.
- [x] **Step 4:** Vorschau: `node tools/vorschau-app.mjs _vorlage <scratchpad>/vorschau-vorlage`, mit dem Artifact-Tool als **neue** Vorschau „Vorlage-App“ veröffentlichen; Link dem Nutzer nennen und in `CLAUDE.md` (Vorschau-Abschnitt) eintragen.
- [x] **Step 5:** Commit, Arbeitsbranch pushen.

**🔎 Meilenstein-Review 5.**

## Meilenstein 6 – Push

### Task 16: Tabellen, Zeitplan, Planung der Erinnerungen

**Files:** Create `supabase/migrations/<version>_kern_push.sql`, `supabase/migrations/<version>_vorlage_erinnerung.sql`

**Interfaces:**
- Produces (SQL):
  - `kern_push_abos` (Pflichtspalten, `benutzer uuid not null default auth.uid() references auth.users(id) on delete cascade` + Index, `endpoint text not null unique`, `p256dh text not null`, `auth_schluessel text not null`, `geraet text`); RLS `for all` mit `benutzer = (select auth.uid()) and (select private.is_allowed())`.
  - `kern_mitteilungen` (Pflichtspalten, `empfaenger uuid not null default auth.uid() references auth.users(id) on delete cascade` + Index, `app text not null`, `quelle_id uuid`, `titel text not null`, `text text not null default ''`, `ziel_url text not null`, `faellig_um timestamptz not null`, `gesendet_um timestamptz`, `fehler text`); Teilindex `(faellig_um) where gesendet_um is null`, Index `(app, quelle_id)`; RLS insert/select/delete nur eigene + `is_allowed`.
  - `kern_push_token_ok(t text) returns boolean` (`security definer`, vergleicht mit `vault.decrypted_secrets` Name `push_cron_token`; `execute` nur `service_role`).
  - Erweiterungen `pg_cron`, `pg_net`; `cron.schedule('kern-send-push', '* * * * *', $$select net.http_post(url := 'https://ilozkxfqiqdyeejcddes.supabase.co/functions/v1/send-push', headers := jsonb_build_object('x-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_token'), 'content-type','application/json'), body := '{}'::jsonb)$$)`.
  - `vorlage_erinnerung_planen()` Trigger after insert/update/delete auf `vorlage_eintraege`: offene (`gesendet_um is null`) Mitteilungen mit `app='vorlage'`, `quelle_id = id` löschen; wenn `erinnerung_um` gesetzt, in der Zukunft und nicht `erledigt` → neue Mitteilung (`empfaenger = coalesce(auth.uid(), new.geaendert_von)`, Titel = Eintragstitel, `ziel_url` `/_vorlage/`).
- [x] **Step 1:** Vault-Geheimnis per `execute_sql` (nicht in der Datei): `select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'), 'push_cron_token');`
- [x] **Step 2:** Migrationen schreiben, prüfen, anwenden (Hook fragt bei `kern_`), Rauchprobe in Transaktion mit Rollback: Eintrag mit Erinnerung in 5 min → 1 offene Mitteilung; Zeit ändern → weiterhin 1; erledigt → 0.
- [x] **Step 3:** Advisors, Typen, Abgleich; Commit.

### Task 17: Edge Function `send-push`

**Files:** Create `supabase/functions/send-push/logik.js`, `logik.test.js`, `index.js` (Deno, JSDoc), `deno.json` (Import `npm:web-push@4.0.0`, `npm:@supabase/supabase-js@2.117.3`)

**Interfaces:**
- Produces: `async function verarbeite(deps: {holeFaellige(): Promise<Mitteilung[]>, holeAbos(empfaenger: string): Promise<Abo[]>, sende(abo: Abo, nutzlast: string): Promise<{status: number}>, markiere(id: string, fehler: string|null): Promise<void>, loescheAbo(id: string): Promise<void>}): Promise<{gesendet: number, fehler: number}>`. Nutzlast JSON `{titel, text, url}`.
- [x] **Step 1: Failing tests** mit Fakes:
  - eine Mitteilung, zwei Abos, beide 201 → 2× `sende`, `markiere(id, null)`.
  - Abo antwortet 410 → `loescheAbo`, Mitteilung trotzdem markiert (`fehler` null, wenn ein anderes Abo ging; sonst `"kein gültiges Abo"`).
  - Empfänger ohne Abo → `markiere(id, "kein Abo")`, kein `sende`.
  - `sende` wirft (Netz) → `markiere(id, <Meldung>)`; die nächste Mitteilung wird trotzdem verarbeitet.
- [x] **Step 2:** FAIL, umsetzen, grün.
- [x] **Step 3:** `index.js`: prüft Header `x-cron-token` per `rpc('kern_push_token_ok')` mit Service-Role-Client (`Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')`), sonst 401; holt höchstens 100 fällige; VAPID aus Secrets `VAPID_PUBLIC`, `VAPID_PRIVATE`, Subject `https://seinengel885.github.io`.
- [x] **Step 4:** VAPID-Schlüssel erzeugen (`npx web-push generate-vapid-keys --json` im Scratchpad); privaten + öffentlichen per `create_edge_function_secret` setzen; öffentlichen in `shared/config.js` als `vapid`. Privaten Schlüssel nirgends speichern.
- [x] **Step 5:** `deploy_edge_function` mit `verify_jwt: false`; Probeaufruf ohne Token → 401 (`curl`), Logs (`get_logs` edge-function) nach einer Minute ohne Fehler.
- [x] **Step 6:** Commit.

### Task 18: Client-Push und Service Worker

**Files:** Create `shared/js/push.js`, `shared/js/push.test.js`, `_vorlage/sw.js`; Modify `_vorlage/main.js`, `_vorlage/index.html`, `_vorlage/e2e/vorlage.spec.js`

**Interfaces:**
- Produces: `urlB64ZuBytes(s: string): Uint8Array`; `pushStatus(): 'nicht-unterstuetzt'|'nicht-erlaubt'|'abgelehnt'|'aktiv'`; `pushAktivieren(opt: {swUrl: string, scope: string, speichern: (abo: {endpoint, p256dh, auth_schluessel, geraet}) => Promise<void>}): Promise<'aktiv'|'abgelehnt'|'nicht-unterstuetzt'>` – fragt die Erlaubnis nur innerhalb des Klicks; `oeffneQuelle` bekommt `aboSpeichern` (Upsert in `kern_push_abos` auf `endpoint`; Demo: no-op).
- [x] **Step 1: Failing tests:** ohne `PushManager` in `window` → `pushStatus() === 'nicht-unterstuetzt'` und `pushAktivieren` liefert `'nicht-unterstuetzt'` ohne `requestPermission`; `Notification.permission === 'denied'` → `'abgelehnt'`; `urlB64ZuBytes` mit bekanntem Wert.
- [x] **Step 2:** FAIL, umsetzen, grün.
- [x] **Step 3:** `_vorlage/sw.js`: `push` → `showNotification(titel, {body: text, data: {url}, icon: 'icons/icon-192.png'})`; `notificationclick` → vorhandenes Fenster fokussieren oder `clients.openWindow(url)`. Registrierung mit `scope: './'`.
- [x] **Step 4:** Vorlage: Knopf „Erinnerungen aktivieren“ (Text je Status; bei `nicht-unterstuetzt`: „Erst zum Home-Bildschirm hinzufügen (Teilen → Zum Home-Bildschirm)“), Knopf „Test-Mitteilung in 1 Minute“ → `mitteilen({titel:"Test", text:"Push funktioniert.", ziel_url:"/_vorlage/", faellig_um: now+60 s})` + Toast.
- [x] **Step 5:** E2E ergänzen (Demo): Knopf sichtbar, Test-Mitteilung zeigt Toast. `npm run check && npm run e2e` grün; Vorschau aktualisieren; Commit, Arbeitsbranch pushen.

### Task 19: Live-Abnahme Push (nach „pushe“)

- [x] **Step 1:** Nutzer um „pushe“ bitten (Vorschau-Link nennen). Nach Freigabe: `git fetch origin main`, mergen, `shared/version.js` Eintrag (nächste `nr`, Zeit Europe/Berlin, „Vorlage-App, gemeinsame Bausteine, Prüfungen“), `npm run check && npm run e2e`, auf `main` pushen (nie force).
- [x] **Step 2:** Warten, bis die Fußzeile die neue Nummer zeigt (`curl` auf `shared/version.js` der Live-Seite).
- [x] **Step 3:** Nutzer bitten, in Supabase → Authentication → URL Configuration `http://localhost:4173/**` als Redirect-Adresse einzutragen (für das Testen am Laptop mit echten Daten).
- [x] **Step 4:** Nutzer: Vorlage zum Home-Bildschirm, anmelden, Eintrag anlegen, auf zweitem Gerät Live-Abgleich sehen, „Erinnerungen aktivieren“, „Test-Mitteilung“. Währenddessen `kern_mitteilungen`/Edge-Logs beobachten und Fehler mit `superpowers:systematic-debugging` beheben.
- [x] **Step 5:** Nutzer bestätigt den Empfang.

**🔎 Meilenstein-Review 6.**

## Meilenstein 7 – Repo-Skills und Chat-Prompt

### Task 20: Skill `neue-app` mit Kopierwerkzeug

**Files:** Create `.claude/skills/neue-app/SKILL.md`, `tools/neue-app.mjs`, `tools/neue-app.test.js`

**Interfaces:**
- Produces: `planeNeueApp(opt: {ordner: string, name: string, praefix: string, css: string}): {dateien: {pfad: string, inhalt: string|Buffer}[]}` (rein, aus `_vorlage/`), Skript `node tools/neue-app.mjs <ordner> "<Name>" <praefix_> <css->` schreibt sie.
- [x] **Step 1: Failing tests:** `vl-` → neues CSS-Präfix in allen `.css`/`.js`; `vorlage_` → neues Präfix; `app.json` richtig; `e2e`-Pfade angepasst; ungültiges Präfix (`"Todo"`, ohne `_`) → Fehler; vorhandener Ordner → Fehler.
- [x] **Step 2:** FAIL, umsetzen, grün.
- [x] **Step 3:** `SKILL.md`: Schritte – Brainstorming → Skript → Startseite-Karte + Icons + Manifest → Migration aus der Vorlage (über Skill `schema-aenderung`) → Tests anpassen → Vorschau.
- [x] **Step 4:** Probelauf in ein Temp-Verzeichnis, `check` auf der Kopie grün; Commit.

### Task 21: Skill `schema-aenderung`, Prompt für den Chat

**Files:** Create `.claude/skills/schema-aenderung/SKILL.md`

- [x] **Step 1:** Ablauf: Migration schreiben (Pflichtspalten, Kommentare, RLS, `kern_verlauf_an`) → `pruefe-migrationen` → `apply_migration` → Rauchprobe (Muster aus Task 11) → `get_advisors` security+performance → `generate_typescript_types` → `shared/types/db.d.ts` → `list_migrations` ↔ Dateien → Löschregel im Klartext (Tabelle/Spalte, betroffene Zeilen, warum, Sicherung vorhanden?).
- [x] **Step 2:** Prompt für den Chat als Datei im Scratchpad (nicht im Repo) schreiben und dem Nutzer geben: `artefakt-bau` wird Wegweiser für alle Web-Apps und Artefakte auf iOS, 3–5 Kernregeln, „Apps und Artefakte werden nur in Claude Code gebaut; Daten dürfen auch im Chat per SQL geändert werden, Struktur nur in Claude Code“, Wissen unter `https://raw.githubusercontent.com/seinengel885/seinengel885.github.io/main/docs/wissen/…`, neues Wissen ins Repo.
- [x] **Step 3:** Commit.

**🔎 Meilenstein-Review 7.**

## Meilenstein 8 – Nächtliche Sicherung

### Task 22: Sicherung im privaten Repo `backups`

**Files (Repo `seinengel885/backups`, per `add_repo` anhängen, Branch `claude/bold-gauss-stx4qe`):** Create `.github/workflows/sicherung.yml`, `werkzeug/fotos.mjs`, `werkzeug/pruefe-dump.sh`, `README.md`.
**Files (dieses Repo):** Delete `tools/backup.mjs` (abgelöst), Eintrag aus `tools/zeilen-ausnahmen.json` entfernen, Verweise in `CLAUDE.md` anpassen.

- [x] **Step 1:** Workflow täglich `cron: '17 2 * * *'` + `workflow_dispatch`; `permissions: contents: write`; Postgres-Client 17 (`apt` aus PGDG); `pg_dump --format=plain --no-owner --no-privileges` für Schema und Daten (`--schema=public --schema=private`, Vault/Auth bewusst nicht) nach `db/dump.sql`; Fotos: `node werkzeug/fotos.mjs` lädt alle Objekte aus Bucket `bilder` per Storage-API nach `bilder/` (nur neue/geänderte, Größe vergleichen); Commit „Sicherung <Datum>“ nur bei Änderungen.
- [x] **Step 2: Wiederherstellungsprobe** im selben Lauf: Service-Container `postgres:17`, Rollen `authenticated`, `anon`, `service_role` und Schema `auth` mit Funktion `auth.uid()`/`auth.jwt()` als Stub anlegen, Dump einspielen (`ON_ERROR_STOP=1`), `pruefe-dump.sh` vergleicht Zeilenzahlen je Tabelle mit den im Dump stehenden `COPY`-Blöcken; Abweichung → Lauf rot.
- [x] **Step 3:** Dem Nutzer die Secrets nennen (Repo `backups` → Settings → Secrets and variables → Actions): **`SUPABASE_DB_URL`** (Supabase → Connect → Session pooler, IPv4, mit Passwort) und **`SUPABASE_SECRET_KEY`** (Project Settings → API Keys → Secret key). Schreibrecht kommt über `GITHUB_TOKEN`, kein weiteres Secret.
- [x] **Step 4:** Nach Anlage: Lauf per `workflow_dispatch` (`gh api -X POST …/dispatches`), Ergebnis prüfen, erste Sicherung im Repo sichtbar, Probe grün.
- [x] **Step 5:** Workflow auf den Standardbranch von `backups` bringen: Nutzer um Freigabe bitten (Cron läuft nur dort).
- [x] **Step 6:** Commit in beiden Repos.

### Task 23: Abschluss

- [x] **Step 1:** Abnahme-Liste der Spec (Abschnitt 6) Punkt für Punkt mit Nachweis (Befehl + Ausgabe) abhaken; `superpowers:verification-before-completion`.
- [x] **Step 2:** Abschluss-Review über den ganzen Branch (pruefer).
- [x] **Step 3:** Nutzer um „pushe“ für den Rest bitten; dann wie Task 19 Step 1.

**🔎 Meilenstein-Review 8 / Gesamt.**
