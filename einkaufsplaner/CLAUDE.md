# Einkaufsplaner (nur hier gültig)

- Der Einkaufsplaner liegt in `einkaufsplaner/` (Einbindung über `shared/backend.js` mit eigenem `data-app`, Schnittstelle im Kopf von `shared/backend.js`), seine Daten aber unter
  `app = 'einkaufsplan'` (so heißt er in der Datenbank und im Fotospeicher weiter).
- Daten: Tabelle `public.docs` (app, collection, id, data jsonb), Verlauf in `public.docs_history`, Fotos im privaten Bucket `bilder`.
- **Vorschau:** `node tools/vorschau.mjs einkaufsplaner einkaufsplan <scratchpad>/vorschau <scratchpad>/rezepte <scratchpad>/einstellungen` baut die Seite mit `shared/demo-backend.js`
  (Beispieldaten, keine Anmeldung, nichts geht an Supabase; Rezepte und Einstellungen als `<id>.json` aus den Ordnern im Scratchpad, da Inhalte nicht im Repo liegen) und gibt die Dateiliste aus. Die Ordner vorher füllen (z. B. aus der zuletzt veröffentlichten Vorschau: `DEMO_DATA.rezepte` bzw. `DEMO_DATA.einstellungen` als `<id>.json`), sonst bleiben Rezepte, Logos, Regeln usw. leer.
  Veröffentlichen wie im allgemeinen Vorschau-Ablauf (Root-`CLAUDE.md`): `file_path` = `<ziel>/index.html`, `root` = `<ziel>`, `files` = die Liste.
  Immer dieselbe Vorschau aktualisieren: https://claude.ai/artifact/2c352bzY4g3bf9WPx6eTmG (Einkaufsplaner); in einer neuen Sitzung erst mit
  `action: "read"` lesen, dann mit `url` veröffentlichen.
- Rezept-Regeln stehen nur in der Datenbank: `einstellungen/regeln` = `{html}` (dort unter „Technik für Claude“ auch Felder und Abläufe);
  die App zeigt sie unter „Regeln“. Ändern gezielt per SQL. Ebenso in `einstellungen`: `einkauf`, `logos` (Geschäfte), `herzen`, `merkmale`.
- **Rezept auf die Einkaufsliste:** nicht selbst in `shopping` schreiben, sondern einen Auftrag anlegen:
  `auftraege/<id>` = `{typ:"einkauf", rezept:"<rezept-id>", pers?, due?}`. Die App führt ihn beim nächsten Öffnen aus
  (Kategorien, Logos, „Immer im Haus“ wie beim Einkaufswagen) und löscht ihn. Steht er noch da, war die App noch nicht offen.
- **kcal prüfen:** Zutaten tragen `g` (Gramm fürs ganze Rezept) und `nw` (id in Sammlung `naehrwerte`, `{name, kcal}` pro 100 g).
  kcal pro Portion = Σ(g × kcal/100) / portionen, ohne optionale Zutaten. Lesen per SQL nur mit den nötigen Feldern
  (kein `jsonb_pretty`), Ändern gezielt mit `jsonb_set`.
- **Begriffe im Einkaufsplaner** (so mit dem Nutzer sprechen): *Logos* = Bio, Angebot und die Geschäfte (im Code `LABELS`,
  Feld `labels` am Eintrag). *Vorschläge* = Chips der Merkliste unter dem Listen-Symbol einer Kategorie in der
  Einkaufsliste (`cfg.merk`, Logos je Kategorie und Vorschlag in `cfg.merkLb[Kategorie][Name]`). Antippen legt einen Eintrag mit ihren Logos an (grüner Haken, wenn er
  offen auf der Liste steht); ändern per langem Druck oder Rechtsklick. *Zuordnungen* = Chips auf der Seite Zuordnung
  (Stichwörter der Kategorien, dazu „Immer im Haus“ und Mengeneinheiten). Sie wirken beim Eingeben eines Eintrags;
  Antippen öffnet sie direkt zum Ändern. Logos sind eine Eigenschaft der einzelnen Zuordnung einer Kategorie (`cfg.zuoLb[Kategorie][Wort]`): Die Zuordnung, die
  einen neuen Eintrag einsortiert, gibt ihm auch ihre Logos. Vorschläge stehen nicht auf der Seite Zuordnung.
- Alt-Code: `einkaufsplaner/`, `shared/backend.js`, `shared/demo-backend.js`, `tools/vorschau.mjs` sind Altbestand (Ausnahmeliste der Prüfungen); neue Apps nutzen `shared/js` und `shared/css`.
