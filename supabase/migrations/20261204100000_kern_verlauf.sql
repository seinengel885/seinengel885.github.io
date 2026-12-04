-- Verlauf: Protokolltabelle und Standard-Trigger für alle kern_/App-Tabellen.

create table public.kern_verlauf (
  id uuid primary key default gen_random_uuid(),
  erstellt_am timestamptz not null default now(),
  tabelle text not null,
  zeilen_id uuid not null,
  alt jsonb not null,
  vorgang text not null check (vorgang in ('update', 'delete')),
  person uuid
);

comment on table public.kern_verlauf is 'Protokoll: alter Zeilenstand vor jedem Ändern oder Löschen; Clients lesen nur, geschrieben wird allein durch kern_verlauf_merken()';
comment on column public.kern_verlauf.id is 'Kennung des Protokolleintrags';
comment on column public.kern_verlauf.erstellt_am is 'Zeitpunkt der Änderung';
comment on column public.kern_verlauf.tabelle is 'Name der Tabelle im Schema public, in der die Zeile stand';
comment on column public.kern_verlauf.zeilen_id is 'id der geänderten oder gelöschten Zeile';
comment on column public.kern_verlauf.alt is 'jsonb: alter Zeilenstand, je Tabelle verschieden';
comment on column public.kern_verlauf.vorgang is 'update oder delete';
comment on column public.kern_verlauf.person is 'auth.uid() der handelnden Person, leer bei Zugriff ohne Anmeldung (z. B. Service-Zugriff)';

create index kern_verlauf_zeile_idx on public.kern_verlauf (tabelle, zeilen_id, erstellt_am desc);

alter table public.kern_verlauf enable row level security;

create policy lesen on public.kern_verlauf for select to authenticated
  using ((select private.is_allowed()));

revoke all on public.kern_verlauf from anon, authenticated;
grant select on public.kern_verlauf to authenticated;

create function public.kern_verlauf_merken()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if to_jsonb(new) - 'geaendert_am' - 'geaendert_von' = to_jsonb(old) - 'geaendert_am' - 'geaendert_von' then
      return new;
    end if;
    insert into public.kern_verlauf (tabelle, zeilen_id, alt, vorgang, person)
      values (tg_table_name, old.id, to_jsonb(old), 'update', auth.uid());
    new.geaendert_am := now();
    new.geaendert_von := auth.uid();
    return new;
  end if;
  insert into public.kern_verlauf (tabelle, zeilen_id, alt, vorgang, person)
    values (tg_table_name, old.id, to_jsonb(old), 'delete', auth.uid());
  return old;
end;
$$;

revoke execute on function public.kern_verlauf_merken() from public, anon, authenticated;

create function public.kern_verlauf_an(t regclass)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  name text := (select relname from pg_catalog.pg_class where oid = t);
begin
  execute format('drop trigger if exists %I on %s', name || '_verlauf', t);
  execute format(
    'create trigger %I before update or delete on %s for each row execute function public.kern_verlauf_merken()',
    name || '_verlauf', t
  );
end;
$$;

revoke execute on function public.kern_verlauf_an(regclass) from public, anon, authenticated;
