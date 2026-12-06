-- Wortliste für die Prüfung „nichts Persönliches im Repo“ (Inhalt nur in der Datenbank).

create table public.kern_privat_begriffe (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  begriff text not null unique check (begriff = lower(begriff))
);

comment on table public.kern_privat_begriffe is 'Wortliste privater Begriffe für tools/pruefe-privat.mjs; ohne Richtlinie: nur Claude/Service-Zugriff (service_role umgeht RLS), die App selbst soll die Liste nie lesen';
comment on column public.kern_privat_begriffe.id is 'Kennung des Begriffs';
comment on column public.kern_privat_begriffe.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.kern_privat_begriffe.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger)';
comment on column public.kern_privat_begriffe.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.kern_privat_begriffe.begriff is 'Begriff in Kleinbuchstaben, eindeutig';

alter table public.kern_privat_begriffe enable row level security;

select public.kern_verlauf_an('public.kern_privat_begriffe');
