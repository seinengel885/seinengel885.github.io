---
name: neue-app
description: Legt eine neue App im Projekt an (Kopie von _vorlage/ mit eigenem Präfix, Startseiten-Karte, Icons, Migration, Vorschau). Verwenden, wenn eine neue App entstehen soll.
---

# Neue App anlegen

Nichts Persönliches ins Repo (Namen, Bezüge, Orte nur in der Datenbank). Im Zweifel Testdaten erfinden.

## Ablauf
1. **Brainstorming** (`superpowers:brainstorming`): Zweck, Daten, Felder klären. Danach Ordner (`a-z`, `0-9`, `-`), Anzeigename, Tabellenpräfix (`todo_`), CSS-Präfix (`td-`) festlegen. Prüfen, dass beide Präfixe frei sind (`app.json` der anderen Apps, Tabellen `kern_`/`docs*` meiden).
2. **Kopieren:** `node tools/neue-app.mjs <ordner> "<Name>" <praefix_> <css->`
   - Ersetzt `vl-` (CSS-Klasse, Variable, Element-Id), `vorlage_` (Tabellen-/Funktionsname), `app: "vorlage"` (mitteilen),
     `/_vorlage/` → `/<ordner>/` (`ziel_url`, e2e), Name in `index.html` (title, Apple-Titel, Überschrift), `manifest.webmanifest`
     (`name`/`short_name`; `start_url`/`scope` bleiben relativ), `app.json`, `sw.js`/`sw-logik.test.js`, `demo-daten.js`.
   - `e2e/vorlage.spec.js` wird `e2e/<ordner>.spec.js`. Icons werden unverändert (binär) kopiert und sind noch die der Vorlage.
   - Bricht ab bei ungültigem Präfix, ungültigem Namen oder vorhandenem Ordner. Bleibt ein „Vorlage“ unersetzt, bricht es ebenfalls ab:
     dann die Ersetzungsliste in `tools/neue-app.mjs` samt Test ergänzen.
3. **Startseite, Icons, Manifest:**
   - `index.html` im Repo-Wurzelordner: Karte für die App ergänzen (Vorlage: bestehende Karten).
   - Eigene Icons in `<ordner>/icons/`: `apple-touch-icon.png` (180 px), `icon-192.png`, `icon-512.png`, `icon.svg`.
   - `<ordner>/manifest.webmanifest` prüfen (Farben, Name).
   - Jede Seite bindet `shared/version.js` und `shared/footer.js` ein (Pflicht; die Vorlage tut es schon).
4. **Werkzeug-Konfiguration:** `<ordner>/**` in `tsconfig.json` (`include`) und `biome.json` (`files.includes`) aufnehmen, wie `_vorlage/**`; für die Zeilengrenze `tools/pruefe-zeilen.mjs` (`BEREICHE`) prüfen.
5. **Datenbank:** Migration der Vorlage (`supabase/migrations/*vorlage_*.sql`) wird **nicht** kopiert. Tabellen mit Präfix über den Skill `schema-aenderung` anlegen (Migration + `apply_migration`, danach Advisors).
   - RLS über `private.is_allowed()`, Kommentare an Tabelle und Spalten, Verlauf eingeschaltet.
   - Keine Default-Grants in diesem Projekt: `revoke all on … from anon, authenticated, service_role;` dann `grant select, insert, update, delete on … to authenticated;`.
   - Danach Typen neu erzeugen (`shared/types/db.d.ts`).
6. **Typen:** Zeilen-/Einfügetypen immer aus `shared/types/db.d.ts` (`Tables<'x'>`, `TablesInsert<'x'>`), nie handgeschriebene Typedefs (sonst fehlen Spalten wie `app`).
7. **Tests anpassen:** Inhalt der Vorlage (Felder, Texte, Demo-Daten, e2e-Abläufe) an die App anpassen; Vorlagen-Tests nicht blind stehen lassen. `npm run check`, danach `npm run e2e`.
8. **Vorschau:** `node tools/vorschau-app.mjs <ordner> <ziel>` (Ziel leer oder mit Marker `.vorschau-app`), mit dem Artifact-Tool veröffentlichen (`file_path` = `<ziel>/index.html`, `root` = `<ziel>`, `files` = ausgegebene Liste). Link in `CLAUDE.md` unter „Vorschau“ eintragen.

## Regeln
- Farben, Abstände, Radien, Schriftgrößen nur als `var(--…)`; gemeinsame Klassen `.b-…`, eigene mit dem CSS-Präfix. Höchstens 300 Zeilen je JS-/CSS-Datei, kein Inline-JS/-CSS.
- Vor der Oberflächenarbeit `docs/wissen/README.md` lesen.
- Live-Gang nur nach Rückfrage; bei Push auf `main` `shared/version.js` ergänzen.
