# Offline-Fähigkeit und Einkaufsplaner auf eigene Tabellen

## Absicht
Auf dem iPhone öffnet sich eine Web-App im Funkloch nicht, wenn sie länger nicht offen war. Ziel: Jede App (Vorlage, Einkaufsplaner, alle künftigen) startet ohne Netz mit dem zuletzt bekannten Stand, nimmt Änderungen offline an und gleicht sie beim nächsten Netz von selbst ab. Konflikte zwischen zwei Geräten werden sinnvoll aufgelöst; im Zweifel geht nichts verloren.

Damit Konflikte klein bleiben und die Offline-Logik nur einmal existiert, zieht der Einkaufsplaner vorher von der Alt-Tabelle `docs` (JSON je Dokument, Altschicht `shared/backend.js`) auf eigene Tabellen mit Präfix und die neue Schicht `shared/js` um.

## Ziele
1. App-Dateien (HTML, CSS, JS, Icons, Schriften) liegen im Service Worker; die App startet offline.
2. Daten jeder Tabelle liegen lokal (IndexedDB); Anzeige sofort aus dem lokalen Stand, danach frischer Stand vom Server.
3. Änderungen offline: sofort lokal sichtbar, in einer Warteschlange (IndexedDB) gemerkt, beim nächsten Netz übertragen (Start, `online`, Sichtbarwerden, Echtzeit wieder verbunden).
4. Konflikte feldweise (Dreiwege-Vergleich), Regeln siehe unten.
5. Einkaufsplaner: eine Sache = eine Zeile, flache Felder, feste ids, Bezüge per id (Regeln in `PROGRAMMIEREN.md` im Repo `zentrale`).
6. Kleine Anzeige, ob offline und wie viele Änderungen warten.

## Nicht-Ziele
- Kein neues Aussehen und keine neue Bedienung im Einkaufsplaner. **Der Code, der Daten liest und schreibt, wird aber zeilenweise umgeschrieben** (kein Adapter, der alte JSON-Formen wie `cfg.merk` nachbaut, sonst wären Konflikte wieder groß). Dieser Code wandert in Module (ES-Module, ≤ 300 Zeilen); reiner Oberflächen-Code in `index.html` bleibt vorerst Altbestand. *(Entscheidung Claude)*
- Keine fremde Sync-Bibliothek (RxDB, PowerSync o. Ä.).
- Anmelden offline (erstmalig) geht nicht; wer angemeldet war, bleibt es.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es läuft)
- Eine Offline-Änderung geht still verloren.
- Ein abgehakter Eintrag verschwindet, obwohl ein anderes Gerät ihn wieder geöffnet hat.
- Die App zeigt offline den Anmeldebildschirm statt der Daten.
- Persönliches landet im öffentlichen Repo (Migration, Tests, Kommentare).

## Vorgehen (gewählt)
| Weg | Bewertung |
|---|---|
| **A: Einkaufsplaner auf eigene Tabellen + Offline-Schicht einmal in `shared/js`** | gewählt vom Nutzer: sauber, keine Dubletten, kleine Konflikte |
| B: `docs` behalten, nur `einstellungen/einkauf` aufteilen, Offline in beiden Schichten | weniger Arbeit, aber doppelte Logik und JSON-Altlast |
| C: nur App-Dateien offline, Schreiben offline gesperrt | erfüllt den Wunsch nicht |

## Konfliktregeln (vom Nutzer festgelegt)
Jede Änderung in der Warteschlange trägt den Stand der Zeile, den das Gerät vorher kannte (Basis). Beim Abgleich: Serverstand holen und je Feld vergleichen.
1. Feld nur lokal geändert → lokale Änderung gilt.
2. Feld nur auf dem Server geändert → Serverstand gilt.
3. Beide gleich geändert → kein Konflikt.
4. Beide verschieden geändert:
   - Haken-Felder (`erledigt`, `abgehakt`): **sicher gewinnt = offen** (`false`). Lieber doppelt kaufen als etwas vergessen.
   - übrige Felder: letzte Änderung gewinnt (Zeitstempel der Änderung).
5. Löschen gegen Ändern:
   - Die Änderung zielt in dieselbe Richtung oder ist harmlos (abgehakt, nur `reihenfolge` geändert) → Löschen gilt.
   - Die Änderung widerspricht (Haken entfernt, oder Inhalt geändert: name, menge, kategorie, logos, Text) → **Zeile bleibt** mit der Änderung (sicher). *(Abgrenzung: Entscheidung Claude)*
   - Je Tabelle in der Einrichtung festgelegt: `harmlos: ["reihenfolge"]`.
6. Löschen gegen Löschen → gelöscht.

Welche Felder „Haken-Felder“ sind, gibt jede Tabelle in ihrer Einrichtung an (z. B. `{ sicher: { erledigt: false } }`).

## Datenmodell Einkaufsplaner (Präfix `ek_`, `einkaufsplaner/app.json`)
Alle Tabellen nach `docs/architektur.md`: RLS über `private.is_allowed()`, Rechte-Block, Kommentare, `kern_verlauf`, `geaendert_am`/`geaendert_von`. Neu für alle Tabellen (auch `vorlage_eintraege`): Spalte `version int` (Trigger zählt hoch), damit der Abgleich bedingt schreiben kann (`where version = Basis`).

| Tabelle | Inhalt (eine Zeile je …) | Herkunft |
|---|---|---|
| `ek_eintraege` | Eintrag der Einkaufsliste: liste, name, menge, kategorie, logos text[], abgehakt, reihenfolge | `shopping` |
| `ek_tage` | Plantag/Joker: datum, gericht, notiz, rezept_id, tags text[], joker, reihenfolge, bewertung, kommentar, info | `days` |
| `ek_rezepte` | Rezept: flache Kopffelder (name, kurz, art, gang, kcal, minuten, portionen, quelle, Merkmale …); `phasen`, `tipps`, `beilagen`, `originale` als jsonb (Fließtext, nur als Ganzes geschrieben) | `rezepte` |
| `ek_zutaten` | Zutat: rezept_id, pos, text, g, naehrwert_id, optional | `rezepte.zutaten` |
| `ek_naehrwerte` | Nährwert: name, kcal je 100 g | `naehrwerte` |
| `ek_bilder` | Rezeptfoto: rezept_id, asset, fokus_x, fokus_y, quelle | `bilder` |
| `ek_lieblinge` | Herz: rezept_id, herz (0/1) | `lieblinge` |
| `ek_herzen` | Zuteilung Herz → Person (person_id, herz) | `einstellungen/herzen` |
| `ek_erfahrungen` | Erfahrung: kategorie, titel, text, bewertung, woche, reihenfolge, kat_reihenfolge | `erfahrungen` |
| `ek_kategorien` | Kategorie der Einkaufsliste: name, reihenfolge | `einstellungen/einkauf.kategorien` (Schlüssel) |
| `ek_zuordnungen` | Stichwort → Kategorie, mit logos text[] | `kategorien[k][]`, `zuoLb` |
| `ek_vorschlaege` | Vorschlag je Kategorie: name, logos text[], reihenfolge | `merk`, `merkLb` |
| `ek_vorrat` | „Immer im Haus“-Wort | `vorrat` |
| `ek_einheiten` | Mengeneinheit | `einheiten` |
| `ek_logos` | Logo: kuerzel, name, farbe, svg; dazu eine Zeile `ek_einstellungen` für `defs` | `einstellungen/logos` |
| `ek_merkmale` | Rezept-Merkmal: feld, name, symbol | `einstellungen/merkmale` |
| `ek_einstellungen` | kleine Einzelwerte (key → text): `regeln` (HTML), `logo_defs` | `einstellungen/regeln`, `logos.defs` |
| `ek_auftraege` | Auftrag „Rezept auf die Liste“: rezept_id, personen, faellig | `auftraege` |

- Aufträge laufen **nur online**: Das Gerät beansprucht den Auftrag zuerst per bedingtem Löschen auf dem Server und führt ihn nur aus, wenn das Löschen eine Zeile traf. So entstehen auf zwei Geräten keine doppelten Einträge. *(Entscheidung Claude)*

- **Umschalten ohne Verlust:** Alte, noch zwischengespeicherte App-Stände schreiben weiter in `docs`. Beim Umschalten sperrt ein Trigger Schreibzugriffe auf `docs` für `app = 'einkaufsplan'` (Fehlermeldung „Bitte App neu laden“); danach läuft die Kopie. Die alte App zeigt dann den Fehler, statt still ins Leere zu schreiben. *(vom Nutzer freigegeben)*
- Migration legt Tabellen an und kopiert die Daten aus `docs` (SQL, im Repo nur Struktur, keine Inhalte). Ids bleiben erhalten (Slugs bzw. bestehende ids); neue Zeilen bekommen `crypto.randomUUID()` vom Gerät, damit offline Anlegen geht.
- `docs`-Zeilen der App `einkaufsplan` bleiben nach der Umstellung stehen, bis der Nutzer nach einer Prüfung das Löschen bestätigt.
- Mitziehen: `einkaufsplaner/CLAUDE.md`, Regeln-HTML „Technik für Claude“ (in der Datenbank), `tools/rezepte-import.py`, `tools/vorschau.mjs`, Demo-Daten, Zeilen-Ausnahmen, Wissen in `zentrale/projekte/apps/wissen/`.

## Offline-Schicht (`shared/js`)
- `lokal.js` (neu): IndexedDB je App: Speicher `zeilen` (Tabelle + id) und `warteschlange` (Reihenfolge, Tabelle, id, Art, Werte, Basis, Zeitpunkt).
- `abgleich.js` (neu, reine Logik): Dreiwege-Zusammenführung nach den Regeln oben; vollständig mit Vitest getestet.
- `tabelle.js`: gleiche Schnittstelle wie heute (`liste`, `abo`, `anlegen`, `aendern`, `loeschen`); schreibt lokal + Warteschlange, liefert sofort, überträgt im Hintergrund. Echtzeit wie bisher, wenn online.
- `quelle.js`/Demo: Demo-Tabellen bleiben ohne Netz und ohne IndexedDB-Pflicht.
- Service Worker je App (`<app>/sw.js`, gemeinsame Logik in `shared/js/sw-cache.js`, per `importScripts`): App-Dateien „erst Speicher, dann im Hintergrund erneuern“; Name des Speichers enthält die Versionsnummer aus `shared/version.js`; Supabase-Aufrufe nie zwischenspeichern. Push-Teil der Vorlage bleibt erhalten.
- Anmeldung: Bei fehlendem Netz bleibt die gespeicherte Sitzung gültig; die Anmeldemaske erscheint nur, wenn wirklich keine Sitzung da ist.
- Anzeige: kleines Symbol im Kopf (Wolke durchgestrichen + Zahl wartender Änderungen); online und leer → unsichtbar.

## Was der Umsetzende selbst entscheidet
- Genaue Spaltentypen, Indizes, Namen der Module; wie die Warteschlange gebündelt wird.
- Ob Fotos (signierte Links) zusätzlich im Service Worker landen (wünschenswert, kein Muss).
- Reihenfolge der Schritte im Plan; Tests nach `docs/wissen/testen.md` (Vitest + Playwright, offline mit `context.setOffline(true)`).

## Prüfung
- `npm run check` grün, `npm run e2e` grün (Desktop + iPhone), u. a.: offline starten, offline ändern, wieder online → Server hat die Änderung; Konfliktfälle als E2E mit zwei Kontexten.
- Echte Daten: Zeilenzahlen je Sammlung in `docs` = Zeilen in den neuen Tabellen.
- Auf dem iPhone nicht automatisch testbar: echtes Funkloch nach Tagen; bestätigt der Nutzer.
