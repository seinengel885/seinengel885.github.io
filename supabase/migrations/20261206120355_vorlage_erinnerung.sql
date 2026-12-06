-- Erinnerungen der App-Vorlage: Änderungen an vorlage_eintraege planen die Mitteilung in kern_mitteilungen neu.

create or replace function public.vorlage_erinnerung_planen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.kern_mitteilungen
      where app = 'vorlage' and quelle_id = old.id and gesendet_um is null;
    return old;
  end if;
  delete from public.kern_mitteilungen
    where app = 'vorlage' and quelle_id = new.id and gesendet_um is null;
  if new.erinnerung_um is not null and new.erinnerung_um > now() and not new.erledigt
     and coalesce(auth.uid(), new.geaendert_von) is not null then
    insert into public.kern_mitteilungen (empfaenger, app, quelle_id, titel, ziel_url, faellig_um)
      values (coalesce(auth.uid(), new.geaendert_von), 'vorlage', new.id, new.titel, '/_vorlage/', new.erinnerung_um);
  end if;
  return new;
end;
$$;

comment on function public.vorlage_erinnerung_planen() is 'Trigger: ersetzt die offene Mitteilung eines Eintrags der App-Vorlage passend zu erinnerung_um und erledigt.';

revoke execute on function public.vorlage_erinnerung_planen() from public, anon, authenticated, service_role;

create trigger vorlage_eintraege_erinnerung
  after insert or update or delete on public.vorlage_eintraege
  for each row execute function public.vorlage_erinnerung_planen();
