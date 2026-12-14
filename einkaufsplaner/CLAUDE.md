# Einkaufsplaner (nur hier gültig)

- Der Einkaufsplaner liegt in `einkaufsplaner/` und nutzt wie alle Apps `shared/js` (Einstieg `main.js`, Datenschicht in `daten/`,
  Service Worker `sw.js`, offline-fähig: lokal zuerst, Warteschlange, Abgleich beim Wiederverbinden). Fotos weiter unter `app = 'einkaufsplan'`.
- Daten: Tabellen `ek_*` (Einträge, Vorschläge, Zuordnungen, Vorrat, Einheiten, Tage, Erfahrungen, Rezepte, Zutaten, Bilder,
  Herzen, Lieblinge, Logos, Merkmale, Einstellungen, Aufträge), Verlauf in `kern_verlauf`, Fotos im privaten Bucket `bilder`.
  Konflikt bei „abgehakt“: im Zweifel bleibt der Eintrag offen.
- **Vorschau:** `node tools/vorschau-app.mjs einkaufsplaner <scratchpad>/vorschau` baut die Seite im Demo-Modus
  (erfundene Beispieldaten aus `daten/demo.js`, keine Anmeldung, nichts geht an Supabase) und gibt die Dateiliste aus.
  Immer dieselbe Vorschau aktualisieren: https://claude.ai/artifact/2c352bzY4g3bf9WPx6eTmG (Einkaufsplaner); in einer neuen Sitzung erst mit
  `action: "read"` lesen, dann mit `url` veröffentlichen.
- Rezept-Regeln stehen nur in der Datenbank: `ek_einstellungen` Schlüssel `regeln` = `{html}` (dort unter „Technik für Claude“ auch Felder und Abläufe);
  die App zeigt sie unter „Regeln“. Ändern gezielt per SQL. Ebenso dort `logo_defs`; Logos, Herzen und Merkmale in `ek_logos`, `ek_herzen`, `ek_merkmale`.
- **Rezept auf die Einkaufsliste:** nicht selbst in `shopping` schreiben, sondern einen Auftrag anlegen:
  Zeile in `ek_auftraege` (`rezept_id` uuid aus `ek_rezepte`, `personen?`, `faellig?`). Die App führt ihn beim nächsten Öffnen (online) aus
  (Kategorien, Logos, „Immer im Haus“ wie beim Einkaufswagen) und löscht ihn. Steht er noch da, war die App noch nicht offen.
- **kcal prüfen:** Zeilen in `ek_zutaten` tragen Gramm fürs ganze Rezept und `naehrwert_id` (`ek_naehrwerte`, kcal pro 100 g).
  kcal pro Portion = Σ(g × kcal/100) / portionen, ohne optionale Zutaten. Lesen per SQL nur mit den nötigen
  Feldern, Ändern gezielt per `update`.
- **Begriffe im Einkaufsplaner** (so mit dem Nutzer sprechen): *Logos* = Bio, Angebot und die Geschäfte (im Code `LABELS`,
  Feld `labels` am Eintrag). *Vorschläge* = Chips der Merkliste unter dem Listen-Symbol einer Kategorie in der
  Einkaufsliste (`cfg.merk`, Logos je Kategorie und Vorschlag in `cfg.merkLb[Kategorie][Name]`). Antippen legt einen Eintrag mit ihren Logos an (grüner Haken, wenn er
  offen auf der Liste steht); ändern per langem Druck oder Rechtsklick. *Zuordnungen* = Chips auf der Seite Zuordnung
  (Stichwörter der Kategorien, dazu „Immer im Haus“ und Mengeneinheiten). Sie wirken beim Eingeben eines Eintrags;
  Antippen öffnet sie direkt zum Ändern. Logos sind eine Eigenschaft der einzelnen Zuordnung einer Kategorie (`cfg.zuoLb[Kategorie][Wort]`): Die Zuordnung, die
  einen neuen Eintrag einsortiert, gibt ihm auch ihre Logos. Vorschläge stehen nicht auf der Seite Zuordnung.
- Alt-Code: `einkaufsplaner/index.html`, `rezepte.js`, `labels.js`, `app.css` sind Altbestand (Ausnahmeliste der Prüfungen); neue Teile nutzen `shared/js` und `shared/css`.
