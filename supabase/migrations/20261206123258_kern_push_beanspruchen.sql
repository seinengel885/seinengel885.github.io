-- Review M6: fällige Mitteilungen vor dem Senden atomar beanspruchen (kein Doppelversand bei überlappenden Läufen),
-- ziel_url nur als Pfad derselben Seite.

create or replace function public.kern_mitteilungen_beanspruchen(anzahl integer default 100)
returns table (id uuid, empfaenger uuid, titel text, text text, ziel_url text)
language sql
security invoker
set search_path = ''
as $$
  update public.kern_mitteilungen m
     set gesendet_um = now()
   where m.id in (
     select o.id from public.kern_mitteilungen o
      where o.gesendet_um is null and o.faellig_um <= now()
      order by o.faellig_um
      limit anzahl
      for update skip locked
   )
  returning m.id, m.empfaenger, m.titel, m.text, m.ziel_url;
$$;

comment on function public.kern_mitteilungen_beanspruchen(integer) is 'Setzt gesendet_um für bis zu anzahl fällige Mitteilungen und gibt sie zurück; nur für die Edge Function send-push (service_role).';

revoke execute on function public.kern_mitteilungen_beanspruchen(integer) from public, anon, authenticated;
grant execute on function public.kern_mitteilungen_beanspruchen(integer) to service_role;

alter table public.kern_mitteilungen
  add constraint kern_mitteilungen_ziel_url_pfad check (ziel_url like '/%' and ziel_url not like '//%');
