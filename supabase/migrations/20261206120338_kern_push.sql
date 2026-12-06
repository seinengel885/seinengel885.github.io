-- Push-Weg: Abos je Gerät, fällige Mitteilungen, Zeitplan (jede Minute) und Token-Prüfung für die Edge Function.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table public.kern_push_abos (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  benutzer uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_schluessel text not null,
  geraet text
);

comment on table public.kern_push_abos is 'Web-Push-Abos je Gerät; abgelaufene löscht die Edge Function';
comment on column public.kern_push_abos.id is 'Kennung des Abos';
comment on column public.kern_push_abos.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.kern_push_abos.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger)';
comment on column public.kern_push_abos.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.kern_push_abos.benutzer is 'Besitzer des Geräts (auth.users)';
comment on column public.kern_push_abos.endpoint is 'Push-Endpunkt des Geräts, eindeutig';
comment on column public.kern_push_abos.p256dh is 'Öffentlicher Schlüssel des Geräts (p256dh)';
comment on column public.kern_push_abos.auth_schluessel is 'Auth-Geheimnis des Abos (auth)';
comment on column public.kern_push_abos.geraet is 'Freie Gerätebeschreibung, leer möglich';

create index kern_push_abos_benutzer_idx on public.kern_push_abos (benutzer);

alter table public.kern_push_abos enable row level security;

create policy eigene on public.kern_push_abos for all to authenticated
  using ((select auth.uid()) = benutzer and (select private.is_allowed()))
  with check ((select auth.uid()) = benutzer and (select private.is_allowed()));

select public.kern_verlauf_an('public.kern_push_abos');

revoke all on public.kern_push_abos from anon, authenticated, service_role;
grant select, insert, update, delete on public.kern_push_abos to authenticated;
grant select, delete on public.kern_push_abos to service_role;

create table public.kern_mitteilungen (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  geaendert_von uuid default auth.uid(),
  empfaenger uuid not null default auth.uid() references auth.users (id) on delete cascade,
  app text not null,
  quelle_id uuid,
  titel text not null,
  text text not null default '',
  ziel_url text not null,
  faellig_um timestamptz not null,
  gesendet_um timestamptz,
  fehler text
);

comment on table public.kern_mitteilungen is 'Geplante Mitteilungen; die Edge Function sendet fällige und setzt gesendet_um oder fehler';
comment on column public.kern_mitteilungen.id is 'Kennung der Mitteilung';
comment on column public.kern_mitteilungen.erstellt_am is 'Zeitpunkt der Anlage';
comment on column public.kern_mitteilungen.geaendert_am is 'Zeitpunkt der letzten Änderung (setzt der Verlaufs-Trigger)';
comment on column public.kern_mitteilungen.geaendert_von is 'auth.uid() der letzten Änderung';
comment on column public.kern_mitteilungen.empfaenger is 'Empfänger (auth.users)';
comment on column public.kern_mitteilungen.app is 'Ordnername der App, die die Mitteilung auslöst';
comment on column public.kern_mitteilungen.quelle_id is 'Kennung des Eintrags in der App, zu dem die Mitteilung gehört';
comment on column public.kern_mitteilungen.titel is 'Titel der Mitteilung';
comment on column public.kern_mitteilungen.text is 'Text der Mitteilung, leer möglich';
comment on column public.kern_mitteilungen.ziel_url is 'Pfad, den ein Tipp auf die Mitteilung öffnet';
comment on column public.kern_mitteilungen.faellig_um is 'Zeitpunkt, ab dem die Mitteilung gesendet wird';
comment on column public.kern_mitteilungen.gesendet_um is 'Zeitpunkt des Versands, leer solange offen';
comment on column public.kern_mitteilungen.fehler is 'Fehlertext des letzten Versuchs, leer ohne Fehler';

create index kern_mitteilungen_empfaenger_idx on public.kern_mitteilungen (empfaenger);
create index kern_mitteilungen_offen_idx on public.kern_mitteilungen (faellig_um) where gesendet_um is null;
create index kern_mitteilungen_quelle_idx on public.kern_mitteilungen (app, quelle_id);

alter table public.kern_mitteilungen enable row level security;

create policy lesen on public.kern_mitteilungen for select to authenticated
  using ((select auth.uid()) = empfaenger and (select private.is_allowed()));
create policy anlegen on public.kern_mitteilungen for insert to authenticated
  with check ((select auth.uid()) = empfaenger and (select private.is_allowed()));
create policy loeschen on public.kern_mitteilungen for delete to authenticated
  using ((select auth.uid()) = empfaenger and (select private.is_allowed()));

select public.kern_verlauf_an('public.kern_mitteilungen');

revoke all on public.kern_mitteilungen from anon, authenticated, service_role;
grant select, insert, delete on public.kern_mitteilungen to authenticated;
grant select, update on public.kern_mitteilungen to service_role;

-- Token-Prüfung: die Edge Function vergleicht den Header x-cron-token mit dem Geheimnis im Vault.
create or replace function public.kern_push_token_ok(t text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets where name = 'push_cron_token' and decrypted_secret = t
  );
$$;

comment on function public.kern_push_token_ok(text) is 'Prüft das Cron-Token der Edge Function send-push gegen das Vault-Geheimnis push_cron_token; nur service_role.';

revoke execute on function public.kern_push_token_ok(text) from public, anon, authenticated;
grant execute on function public.kern_push_token_ok(text) to service_role;

select cron.schedule(
  'kern-send-push',
  '* * * * *',
  $$select net.http_post(
    url := 'https://ilozkxfqiqdyeejcddes.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object(
      'x-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_token'),
      'content-type', 'application/json'
    ),
    body := '{}'::jsonb
  )$$
);
