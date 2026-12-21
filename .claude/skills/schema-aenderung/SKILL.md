---
name: schema-aenderung
description: Ändert die Datenbankstruktur (Tabelle, Spalte, Richtlinie, Funktion) per Migration mit Rauchprobe, Advisors und Typen. Verwenden bei jeder Strukturänderung in Supabase.
---

# Schema ändern

Daten per SQL ändern ist erlaubt; **Struktur nur mit Migration**. Nichts Persönliches in Dateien oder Testdaten (erfundene Werte wie „Probe-Eintrag“).

## Vorab
- Eigenes Präfix (aus `<ordner>/app.json`): ohne Rückfrage. Fremde Präfixe (`kern_`, `docs`, `docs_history`, `allowed_users`, `private.*`) oder kein Präfix: **vorher den Nutzer fragen**.
- Neue Tabelle oder Spalte: Aufbau nach `daten.md` im App-Wissen (Ort siehe `CLAUDE.md`), mit Zugriffsprobe.
- Bestehende Struktur ansehen (`list_tables`), Muster: `supabase/migrations/20261206113929_vorlage_eintraege.sql`.

## Ablauf
1. **Migration schreiben:** `supabase/migrations/<zeit>_<name>.sql`. Pro neuer Tabelle:
   - Pflichtspalten: `id uuid primary key default gen_random_uuid()`, `erstellt_am`, `geaendert_am`, `geaendert_von` (wie im Muster).
   - `comment on table` und `comment on column` für jede Spalte.
   - RLS: `alter table … enable row level security;` Richtlinie mit `(select private.is_allowed())` in `using` **und** `with check`, ohne `or`. Gilt auch für `alter policy`.
   - Verlauf: `select public.kern_verlauf_an('public.<tabelle>');`
   - App-Tabellen, die `shared/js/tabelle.js` lädt: Pflicht `alter publication supabase_realtime add table public.<tabelle>;` (Muster wie oben).
   - **Keine Default-Grants** in diesem Projekt (neue Tabellen haben nur TRUNCATE/REFERENCES/TRIGGER):
     `revoke all on … from anon, authenticated, service_role;` dann `grant select, insert, update, delete on … to authenticated;`.
     `service_role` nur, wenn eine Edge Function es braucht, dann minimal. Nie `grant all`, an `authenticated` nie mehr als select/insert/update/delete.
2. **Prüfen:** `npm run check` (enthält `pruefe-migrationen` und `pruefe-rechte`).
3. **Anwenden:** MCP `apply_migration` (`name` ohne Zeitstempel). Endet es mit Gateway-Fehler: erst `list_migrations` prüfen, ob sie doch angewendet wurde, dann ggf. wiederholen.
4. **Version angleichen:** `list_migrations`; die Datei auf die von der DB vergebene Version umbenennen (Dateien und DB müssen übereinstimmen).
5. **Rauchprobe** als `authenticated` in `begin … rollback` (`execute_sql`), nichts bleibt zurück:
   ```sql
   begin;
   select set_config('request.jwt.claims', json_build_object(
     'sub', (select id from auth.users where email = (select email from public.allowed_users limit 1)),
     'role', 'authenticated',
     'email', (select email from public.allowed_users limit 1))::text, true);
   set local role authenticated;
   insert into public.<tabelle> (<spalte>) values ('Probe-Eintrag');
   select count(*) from public.<tabelle>;
   update public.<tabelle> set <spalte> = 'Probe-Änderung' where <spalte> = 'Probe-Eintrag';
   delete from public.<tabelle> where <spalte> = 'Probe-Änderung';
   rollback;
   ```
   Auch die Fehlerfälle prüfen (Check-Constraints, fehlende Rechte als `anon`).
6. **Advisors:** `get_advisors` für `security` und `performance`; Funde beheben (neue Migration).
7. **Typen:** `generate_typescript_types`; in `shared/types/db.d.ts` nur den Teil `Database` ersetzen. Kopfkommentar und die gekürzten Hilfstypen `Tables`/`TablesInsert`/`TablesUpdate` am Ende behalten. Im Code Typen nur über diese Hilfstypen, nie handgeschrieben.
8. **Abgleich:** `list_migrations` gegen `supabase/migrations/` (gleiche Versionen und Namen); `npm run check` grün; committen.

## Löschen
`drop table`, `drop column`, `truncate`, `delete` ohne enge Bedingung: **vorher im Klartext** an den Nutzer schreiben:
- was gelöscht wird (Tabelle/Spalte),
- wie viele Zeilen betroffen sind (vorher zählen),
- warum,
- ob eine Sicherung existiert.

Erst nach Bestätigung ausführen.

## Regeln
- Struktur nie direkt per `execute_sql`, immer Migration.