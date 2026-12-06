-- Beispieltabelle der App-Vorlage: Einträge mit optionaler Erinnerung.

create table public.vorlage_eintraege (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  titel text not null check (char_length(btrim(titel)) between 1 and 200),
  erledigt boolean not null default false,
  erinnerung_um timestamptz
);

comment on table public.vorlage_eintraege is 'Beispieleinträge der App-Vorlage (Titel, erledigt, optionale Erinnerung)';
comment on column public.vorlage_eintraege.id is 'Kennung des Eintrags';
comment on column public.vorlage_eintraege.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.vorlage_eintraege.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger)';
comment on column public.vorlage_eintraege.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.vorlage_eintraege.titel is 'Titel, 1 bis 200 Zeichen ohne umgebende Leerzeichen';
comment on column public.vorlage_eintraege.erledigt is 'true, wenn der Eintrag abgehakt ist';
comment on column public.vorlage_eintraege.erinnerung_um is 'Zeitpunkt der Erinnerung, leer ohne Erinnerung';

alter table public.vorlage_eintraege enable row level security;

create policy erlaubt on public.vorlage_eintraege for all to authenticated
  using ((select private.is_allowed()))
  with check ((select private.is_allowed()));

select public.kern_verlauf_an('public.vorlage_eintraege');

alter publication supabase_realtime add table public.vorlage_eintraege;
