-- Eigene Tabellen des Einkaufsplaners (Präfix ek_), nur Struktur. Bezüge über uuid; frühere Slug-Kennungen als Spalte slug.
-- Kategorien bleiben Konstanten im Code. Versionsmarke für bedingtes Schreiben ist geaendert_am.

create table public.ek_rezepte (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) > 0),
  kurz text,
  art text,
  gang text,
  kcal integer check (kcal >= 0),
  minuten integer check (minuten >= 0),
  portionen integer check (portionen > 0),
  quelle text,
  merkmale text[] not null default '{}',
  beilage_hinweis text,
  phasen jsonb not null default '[]'::jsonb,
  tipps jsonb not null default '[]'::jsonb,
  beilagen jsonb not null default '[]'::jsonb,
  originale jsonb not null default '[]'::jsonb
);

comment on table public.ek_rezepte is 'Rezepte des Einkaufsplaners (Kopfdaten und Ablauf; Zutaten in ek_zutaten)';
comment on column public.ek_rezepte.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_rezepte.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_rezepte.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_rezepte.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_rezepte.slug is 'Lesbare Kennung des Rezepts (Kleinbuchstaben, Ziffern, Bindestriche); Bezüge laufen über id';
comment on column public.ek_rezepte.name is 'Name des Rezepts';
comment on column public.ek_rezepte.kurz is 'Kurzbeschreibung';
comment on column public.ek_rezepte.art is 'Art des Gerichts (Auswahl im Code)';
comment on column public.ek_rezepte.gang is 'Gang, leer für Hauptgericht';
comment on column public.ek_rezepte.kcal is 'kcal pro Portion';
comment on column public.ek_rezepte.minuten is 'Zubereitungszeit in Minuten';
comment on column public.ek_rezepte.portionen is 'Zahl der Portionen, auf die sich die Zutatenmengen beziehen';
comment on column public.ek_rezepte.quelle is 'Herkunft des Rezepts';
comment on column public.ek_rezepte.merkmale is 'Merkmale des Rezepts als Schlüssel aus ek_merkmale.feld';
comment on column public.ek_rezepte.beilage_hinweis is 'Hinweis über den Beilagen';
comment on column public.ek_rezepte.phasen is 'jsonb: [{titel, schritte: [{text, sub?: [text]}]}] – Abschnitte der Zubereitung';
comment on column public.ek_rezepte.tipps is 'jsonb: [{titel, text}] – Tipps zum Rezept';
comment on column public.ek_rezepte.beilagen is 'jsonb: [{name, text}] – passende Beilagen';
comment on column public.ek_rezepte.originale is 'jsonb: [{asset, titel}] – Fotos der Originalvorlage im Bucket bilder';

alter table public.ek_rezepte enable row level security;

create policy erlaubt on public.ek_rezepte for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_rezepte from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_rezepte to authenticated;

select public.kern_verlauf_an('public.ek_rezepte');

alter publication supabase_realtime add table public.ek_rezepte;

create table public.ek_naehrwerte (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) > 0),
  kcal numeric not null check (kcal >= 0)
);

comment on table public.ek_naehrwerte is 'Nährwerte je Lebensmittel (kcal pro 100 g) für die kcal-Rechnung der Rezepte';
comment on column public.ek_naehrwerte.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_naehrwerte.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_naehrwerte.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_naehrwerte.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_naehrwerte.slug is 'Lesbare Kennung des Lebensmittels; Bezüge laufen über id';
comment on column public.ek_naehrwerte.name is 'Name des Lebensmittels';
comment on column public.ek_naehrwerte.kcal is 'kcal pro 100 g';

alter table public.ek_naehrwerte enable row level security;

create policy erlaubt on public.ek_naehrwerte for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_naehrwerte from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_naehrwerte to authenticated;

select public.kern_verlauf_an('public.ek_naehrwerte');

alter publication supabase_realtime add table public.ek_naehrwerte;

create table public.ek_zutaten (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  rezept_id uuid not null references public.ek_rezepte (id) on delete cascade,
  pos integer not null check (pos >= 0),
  menge text,
  text text not null check (char_length(btrim(text)) > 0),
  g numeric check (g >= 0),
  naehrwert_id uuid references public.ek_naehrwerte (id) on delete set null,
  optional boolean not null default false
);

create unique index ek_zutaten_rezept_pos on public.ek_zutaten (rezept_id, pos);
create index ek_zutaten_naehrwert on public.ek_zutaten (naehrwert_id);

comment on table public.ek_zutaten is 'Zutaten eines Rezepts in fester Reihenfolge';
comment on column public.ek_zutaten.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_zutaten.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_zutaten.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_zutaten.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_zutaten.rezept_id is 'Rezept, zu dem die Zutat gehört';
comment on column public.ek_zutaten.pos is 'Position in der Zutatenliste, ab 0';
comment on column public.ek_zutaten.menge is 'Mengenangabe wie angezeigt';
comment on column public.ek_zutaten.text is 'Bezeichnung der Zutat';
comment on column public.ek_zutaten.g is 'Gramm für das ganze Rezept (für die kcal-Rechnung)';
comment on column public.ek_zutaten.naehrwert_id is 'Nährwert für die kcal-Rechnung, leer ohne Rechnung';
comment on column public.ek_zutaten.optional is 'true, wenn die Zutat optional ist (zählt nicht zu den kcal)';

alter table public.ek_zutaten enable row level security;

create policy erlaubt on public.ek_zutaten for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_zutaten from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_zutaten to authenticated;

select public.kern_verlauf_an('public.ek_zutaten');

alter publication supabase_realtime add table public.ek_zutaten;

create table public.ek_bilder (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  rezept_id uuid not null references public.ek_rezepte (id) on delete cascade,
  asset text not null,
  fokus_x integer check (fokus_x between 0 and 100),
  fokus_y integer check (fokus_y between 0 and 100),
  quelle text
);

create unique index ek_bilder_rezept on public.ek_bilder (rezept_id);

comment on table public.ek_bilder is 'Eigenes Foto je Rezept (Datei im Bucket bilder) mit Bildausschnitt';
comment on column public.ek_bilder.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_bilder.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_bilder.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_bilder.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_bilder.rezept_id is 'Rezept des Fotos, höchstens ein Foto je Rezept';
comment on column public.ek_bilder.asset is 'Pfad der Datei im Bucket bilder';
comment on column public.ek_bilder.fokus_x is 'Waagrechter Bildausschnitt in Prozent, leer = Mitte';
comment on column public.ek_bilder.fokus_y is 'Senkrechter Bildausschnitt in Prozent, leer = Mitte';
comment on column public.ek_bilder.quelle is 'Herkunft des Fotos';

alter table public.ek_bilder enable row level security;

create policy erlaubt on public.ek_bilder for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_bilder from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_bilder to authenticated;

select public.kern_verlauf_an('public.ek_bilder');

alter publication supabase_realtime add table public.ek_bilder;

create table public.ek_herzen (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  herz integer not null unique check (herz >= 0),
  person_id uuid not null unique
);

comment on table public.ek_herzen is 'Zuteilung der Herzfarben zu Personen (jede Person nimmt sich eine Farbe)';
comment on column public.ek_herzen.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_herzen.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_herzen.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_herzen.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_herzen.herz is 'Nummer der Herzfarbe (Konstante im Code)';
comment on column public.ek_herzen.person_id is 'auth.uid() der Person, der die Farbe gehört';

alter table public.ek_herzen enable row level security;

create policy erlaubt on public.ek_herzen for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_herzen from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_herzen to authenticated;

select public.kern_verlauf_an('public.ek_herzen');

alter publication supabase_realtime add table public.ek_herzen;

create table public.ek_lieblinge (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  rezept_id uuid not null references public.ek_rezepte (id) on delete cascade,
  herz integer not null check (herz >= 0)
);

create unique index ek_lieblinge_rezept_herz on public.ek_lieblinge (rezept_id, herz);

comment on table public.ek_lieblinge is 'Herzen an Rezepten: Rezept ist Liebling der Person mit dieser Herzfarbe';
comment on column public.ek_lieblinge.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_lieblinge.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_lieblinge.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_lieblinge.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_lieblinge.rezept_id is 'Rezept mit Herz';
comment on column public.ek_lieblinge.herz is 'Nummer der Herzfarbe (siehe ek_herzen)';

alter table public.ek_lieblinge enable row level security;

create policy erlaubt on public.ek_lieblinge for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_lieblinge from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_lieblinge to authenticated;

select public.kern_verlauf_an('public.ek_lieblinge');

alter publication supabase_realtime add table public.ek_lieblinge;

create table public.ek_tage (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  datum date not null,
  gericht text not null default '',
  notiz text not null default '',
  rezept_id uuid references public.ek_rezepte (id) on delete set null,
  tags text[] not null default '{}',
  joker boolean not null default false,
  reihenfolge numeric not null default 0,
  bewertung text,
  kommentar text not null default '',
  info text
);

create index ek_tage_rezept on public.ek_tage (rezept_id);
create index ek_tage_datum on public.ek_tage (datum);

comment on table public.ek_tage is 'Wochenplan: Gerichte je Tag (mehrere je Tag möglich)';
comment on column public.ek_tage.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_tage.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_tage.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_tage.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_tage.datum is 'Tag des Gerichts';
comment on column public.ek_tage.gericht is 'Angezeigter Name des Gerichts';
comment on column public.ek_tage.notiz is 'Notiz zum Tag';
comment on column public.ek_tage.rezept_id is 'Verknüpftes Rezept, leer ohne Rezept';
comment on column public.ek_tage.tags is 'Markierungen des Gerichts';
comment on column public.ek_tage.joker is 'true für einen Joker-Tag';
comment on column public.ek_tage.reihenfolge is 'Reihenfolge innerhalb des Tages';
comment on column public.ek_tage.bewertung is 'Bewertung nach dem Essen, leer ohne Bewertung';
comment on column public.ek_tage.kommentar is 'Kommentar zur Bewertung';
comment on column public.ek_tage.info is 'Zusatzinfo zum Tag';

alter table public.ek_tage enable row level security;

create policy erlaubt on public.ek_tage for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_tage from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_tage to authenticated;

select public.kern_verlauf_an('public.ek_tage');

alter publication supabase_realtime add table public.ek_tage;

create table public.ek_eintraege (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  liste text not null,
  name text not null check (char_length(btrim(name)) > 0),
  menge text not null default '',
  kategorie text not null,
  logos text[] not null default '{}',
  abgehakt boolean not null default false,
  reihenfolge numeric not null default 0,
  rezept_id uuid references public.ek_rezepte (id) on delete set null,
  rezept_name text,
  personen integer check (personen > 0),
  faellig date
);

create index ek_eintraege_rezept on public.ek_eintraege (rezept_id);

comment on table public.ek_eintraege is 'Einträge der Einkaufslisten';
comment on column public.ek_eintraege.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_eintraege.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_eintraege.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_eintraege.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_eintraege.liste is 'Kennung der Einkaufsliste';
comment on column public.ek_eintraege.name is 'Bezeichnung des Eintrags';
comment on column public.ek_eintraege.menge is 'Mengenangabe';
comment on column public.ek_eintraege.kategorie is 'Kategorie (Konstante im Code)';
comment on column public.ek_eintraege.logos is 'Kürzel der Logos (siehe ek_logos und feste Logos im Code)';
comment on column public.ek_eintraege.abgehakt is 'true, wenn der Eintrag abgehakt ist';
comment on column public.ek_eintraege.reihenfolge is 'Reihenfolge innerhalb der Kategorie';
comment on column public.ek_eintraege.rezept_id is 'Rezept, aus dem der Eintrag stammt, leer sonst';
comment on column public.ek_eintraege.rezept_name is 'Name des Rezepts zum Zeitpunkt des Eintragens';
comment on column public.ek_eintraege.personen is 'Personenzahl, für die das Rezept eingetragen wurde';
comment on column public.ek_eintraege.faellig is 'Tag, bis zu dem der Eintrag gebraucht wird';

alter table public.ek_eintraege enable row level security;

create policy erlaubt on public.ek_eintraege for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_eintraege from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_eintraege to authenticated;

select public.kern_verlauf_an('public.ek_eintraege');

alter publication supabase_realtime add table public.ek_eintraege;

create table public.ek_erfahrungen (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  kategorie text not null,
  titel text not null default '',
  text text not null default '',
  bewertung text,
  woche integer,
  reihenfolge numeric not null default 0,
  kat_reihenfolge numeric not null default 0
);

comment on table public.ek_erfahrungen is 'Erfahrungen: Notizen je Kategorie und Woche';
comment on column public.ek_erfahrungen.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_erfahrungen.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_erfahrungen.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_erfahrungen.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_erfahrungen.kategorie is 'Kategorie der Erfahrung';
comment on column public.ek_erfahrungen.titel is 'Titel';
comment on column public.ek_erfahrungen.text is 'Inhalt';
comment on column public.ek_erfahrungen.bewertung is 'Bewertung, leer ohne Bewertung';
comment on column public.ek_erfahrungen.woche is 'Woche, auf die sich die Erfahrung bezieht';
comment on column public.ek_erfahrungen.reihenfolge is 'Reihenfolge innerhalb der Kategorie';
comment on column public.ek_erfahrungen.kat_reihenfolge is 'Reihenfolge der Kategorie';

alter table public.ek_erfahrungen enable row level security;

create policy erlaubt on public.ek_erfahrungen for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_erfahrungen from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_erfahrungen to authenticated;

select public.kern_verlauf_an('public.ek_erfahrungen');

alter publication supabase_realtime add table public.ek_erfahrungen;

create table public.ek_zuordnungen (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  kategorie text not null,
  wort text not null check (char_length(btrim(wort)) > 0),
  fest boolean not null default false,
  logos text[] not null default '{}'
);

alter table public.ek_zuordnungen add constraint ek_zuordnungen_kategorie_wort unique (kategorie, wort);

comment on table public.ek_zuordnungen is 'Zuordnungen: Stichwörter, die neue Einträge einer Kategorie zuordnen, samt Logos';
comment on column public.ek_zuordnungen.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_zuordnungen.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_zuordnungen.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_zuordnungen.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_zuordnungen.kategorie is 'Kategorie (Konstante im Code)';
comment on column public.ek_zuordnungen.wort is 'Stichwort ohne Vorrang-Zeichen';
comment on column public.ek_zuordnungen.fest is 'true, wenn das Stichwort Vorrang vor der Vermutung hat';
comment on column public.ek_zuordnungen.logos is 'Kürzel der Logos, die ein so zugeordneter Eintrag bekommt';

alter table public.ek_zuordnungen enable row level security;

create policy erlaubt on public.ek_zuordnungen for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_zuordnungen from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_zuordnungen to authenticated;

select public.kern_verlauf_an('public.ek_zuordnungen');

alter publication supabase_realtime add table public.ek_zuordnungen;

create table public.ek_vorschlaege (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  kategorie text not null,
  name text not null check (char_length(btrim(name)) > 0),
  logos text[] not null default '{}',
  reihenfolge numeric not null default 0
);

alter table public.ek_vorschlaege add constraint ek_vorschlaege_kategorie_name unique (kategorie, name);

comment on table public.ek_vorschlaege is 'Vorschläge: Merkliste je Kategorie in der Einkaufsliste, samt Logos';
comment on column public.ek_vorschlaege.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_vorschlaege.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_vorschlaege.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_vorschlaege.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_vorschlaege.kategorie is 'Kategorie (Konstante im Code)';
comment on column public.ek_vorschlaege.name is 'Bezeichnung des Vorschlags';
comment on column public.ek_vorschlaege.logos is 'Kürzel der Logos, die der Eintrag beim Antippen bekommt';
comment on column public.ek_vorschlaege.reihenfolge is 'Reihenfolge innerhalb der Kategorie';

alter table public.ek_vorschlaege enable row level security;

create policy erlaubt on public.ek_vorschlaege for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_vorschlaege from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_vorschlaege to authenticated;

select public.kern_verlauf_an('public.ek_vorschlaege');

alter publication supabase_realtime add table public.ek_vorschlaege;

create table public.ek_vorrat (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  wort text not null unique check (char_length(btrim(wort)) > 0)
);

comment on table public.ek_vorrat is 'Immer im Haus: Wörter, deren Einträge nicht auf die Einkaufsliste kommen';
comment on column public.ek_vorrat.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_vorrat.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_vorrat.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_vorrat.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_vorrat.wort is 'Wort';

alter table public.ek_vorrat enable row level security;

create policy erlaubt on public.ek_vorrat for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_vorrat from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_vorrat to authenticated;

select public.kern_verlauf_an('public.ek_vorrat');

alter publication supabase_realtime add table public.ek_vorrat;

create table public.ek_einheiten (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  wort text not null unique check (char_length(btrim(wort)) > 0)
);

comment on table public.ek_einheiten is 'Mengeneinheiten, die beim Eingeben als Menge erkannt werden';
comment on column public.ek_einheiten.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_einheiten.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_einheiten.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_einheiten.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_einheiten.wort is 'Einheit';

alter table public.ek_einheiten enable row level security;

create policy erlaubt on public.ek_einheiten for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_einheiten from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_einheiten to authenticated;

select public.kern_verlauf_an('public.ek_einheiten');

alter publication supabase_realtime add table public.ek_einheiten;

create table public.ek_logos (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  kuerzel text not null unique check (char_length(btrim(kuerzel)) > 0),
  name text not null,
  farbe text,
  svg text not null default '',
  woerter text[] not null default '{}',
  reihenfolge numeric not null default 0
);

comment on table public.ek_logos is 'Logos der Geschäfte (feste Logos wie Bio stehen im Code)';
comment on column public.ek_logos.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_logos.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_logos.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_logos.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_logos.kuerzel is 'Kürzel, gespeichert an Einträgen, Zuordnungen und Vorschlägen';
comment on column public.ek_logos.name is 'Name des Geschäfts';
comment on column public.ek_logos.farbe is 'Farbe des Logos (CSS-Farbwert)';
comment on column public.ek_logos.svg is 'SVG-Inhalt des Logos';
comment on column public.ek_logos.woerter is 'Weitere Wörter, an denen das Logo in einer Eingabe erkannt wird';
comment on column public.ek_logos.reihenfolge is 'Reihenfolge in Zeilen und Auswahl';

alter table public.ek_logos enable row level security;

create policy erlaubt on public.ek_logos for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_logos from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_logos to authenticated;

select public.kern_verlauf_an('public.ek_logos');

alter publication supabase_realtime add table public.ek_logos;

create table public.ek_merkmale (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  feld text not null unique,
  name text not null,
  symbol text not null default '',
  reihenfolge numeric not null default 0
);

comment on table public.ek_merkmale is 'Merkmale der Rezepte (Feld im Rezept, Name, Symbol)';
comment on column public.ek_merkmale.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_merkmale.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_merkmale.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_merkmale.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_merkmale.feld is 'Schlüssel des Merkmals, wie er in ek_rezepte.merkmale steht';
comment on column public.ek_merkmale.name is 'Angezeigter Name';
comment on column public.ek_merkmale.symbol is 'Angezeigtes Symbol';
comment on column public.ek_merkmale.reihenfolge is 'Reihenfolge der Anzeige';

alter table public.ek_merkmale enable row level security;

create policy erlaubt on public.ek_merkmale for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_merkmale from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_merkmale to authenticated;

select public.kern_verlauf_an('public.ek_merkmale');

alter publication supabase_realtime add table public.ek_merkmale;

create table public.ek_einstellungen (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  schluessel text not null unique,
  wert text not null default ''
);

comment on table public.ek_einstellungen is 'Einzelne Einstellungen als Text (z. B. regeln, logo_defs)';
comment on column public.ek_einstellungen.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_einstellungen.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_einstellungen.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_einstellungen.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_einstellungen.schluessel is 'Name der Einstellung: regeln (HTML der Rezept-Regeln) oder logo_defs (gemeinsame SVG-Definitionen der Logos)';
comment on column public.ek_einstellungen.wert is 'Wert der Einstellung';

alter table public.ek_einstellungen enable row level security;

create policy erlaubt on public.ek_einstellungen for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_einstellungen from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_einstellungen to authenticated;

select public.kern_verlauf_an('public.ek_einstellungen');

alter publication supabase_realtime add table public.ek_einstellungen;

create table public.ek_auftraege (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  rezept_id uuid not null references public.ek_rezepte (id) on delete cascade,
  personen integer check (personen > 0),
  faellig date
);

create index ek_auftraege_rezept on public.ek_auftraege (rezept_id);

comment on table public.ek_auftraege is 'Aufträge an die App (Rezept auf die Einkaufsliste); ein Gerät beansprucht ihn per bedingtem Löschen';
comment on column public.ek_auftraege.id is 'Kennung der Zeile (vergibt das Gerät)';
comment on column public.ek_auftraege.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.ek_auftraege.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger; dient als Versionsmarke)';
comment on column public.ek_auftraege.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.ek_auftraege.rezept_id is 'Rezept, dessen Zutaten auf die Einkaufsliste sollen';
comment on column public.ek_auftraege.personen is 'Personenzahl, leer = Portionen des Rezepts';
comment on column public.ek_auftraege.faellig is 'Tag, bis zu dem die Zutaten gebraucht werden';

alter table public.ek_auftraege enable row level security;

create policy erlaubt on public.ek_auftraege for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

revoke all on public.ek_auftraege from anon, authenticated, service_role;
grant select, insert, update, delete on public.ek_auftraege to authenticated;

select public.kern_verlauf_an('public.ek_auftraege');

alter publication supabase_realtime add table public.ek_auftraege;
