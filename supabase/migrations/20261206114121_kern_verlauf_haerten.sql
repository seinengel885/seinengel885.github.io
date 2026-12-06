-- Verlauf härten (Review M4): Wortliste nicht über den Verlauf lesbar, Rechte enger,
-- Zieltabelle beim Einschalten prüfen, Zeitstempel unveränderter Zeilen nicht fälschbar.

alter policy lesen on public.kern_verlauf
  using ((select private.is_allowed()) and tabelle <> 'kern_privat_begriffe');

revoke insert, update, delete, truncate on public.kern_verlauf from service_role;
revoke all on public.kern_privat_begriffe from anon, authenticated;

create or replace function public.kern_verlauf_merken()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if to_jsonb(new) - 'geaendert_am' - 'geaendert_von' = to_jsonb(old) - 'geaendert_am' - 'geaendert_von' then
      new.geaendert_am := old.geaendert_am;
      new.geaendert_von := old.geaendert_von;
      return new;
    end if;
    insert into public.kern_verlauf (tabelle, zeilen_id, alt, vorgang, person)
      values (tg_table_name, old.id, to_jsonb(old), 'update', auth.uid());
    new.geaendert_am := now();
    new.geaendert_von := auth.uid();
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.kern_verlauf (tabelle, zeilen_id, alt, vorgang, person)
      values (tg_table_name, old.id, to_jsonb(old), 'delete', auth.uid());
    return old;
  end if;
  raise exception 'kern_verlauf_merken: nur für before update or delete gedacht (%)', tg_op;
end;
$$;

comment on function public.kern_verlauf_merken() is 'Verlaufs-Trigger: sichert den alten Stand nach kern_verlauf und setzt geaendert_am/geaendert_von (Service-Zugriff setzt geaendert_von auf leer). Nicht für Tabellen mit stored generated columns.';

create or replace function public.kern_verlauf_an(t regclass)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  schema_name text;
  name text;
begin
  select n.nspname, c.relname into schema_name, name
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where c.oid = t;
  if schema_name <> 'public' then
    raise exception 'kern_verlauf_an: nur Tabellen in public (%)', t;
  end if;
  if not exists (select 1 from pg_catalog.pg_attribute
      where attrelid = t and attname = 'id' and atttypid = 'uuid'::regtype and not attisdropped)
    or not exists (select 1 from pg_catalog.pg_attribute
      where attrelid = t and attname = 'geaendert_am' and not attisdropped)
    or not exists (select 1 from pg_catalog.pg_attribute
      where attrelid = t and attname = 'geaendert_von' and not attisdropped) then
    raise exception 'kern_verlauf_an: % braucht id uuid, geaendert_am und geaendert_von', t;
  end if;
  execute format('drop trigger if exists %I on %s', name || '_verlauf', t);
  execute format(
    'create trigger %I before update or delete on %s for each row execute function public.kern_verlauf_merken()',
    name || '_verlauf', t
  );
end;
$$;

comment on function public.kern_verlauf_an(regclass) is 'Schaltet den Verlauf für eine Tabelle in public ein; nur in Migrationen aufrufen.';

revoke execute on function public.kern_verlauf_merken() from service_role;
revoke execute on function public.kern_verlauf_an(regclass) from service_role;
