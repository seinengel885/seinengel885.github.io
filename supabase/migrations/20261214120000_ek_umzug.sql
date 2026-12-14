-- Umzug des Einkaufsplaners von public.docs (app = 'einkaufsplan') in die ek_-Tabellen.
-- Zuerst sperrt ein Trigger Schreibzugriffe der alten App auf docs (alte Geräte melden „Bitte App neu laden“),
-- ausgenommen die Zwischenablage collection = 'import' (Rezept-Import über Chrome), dann werden die Daten kopiert. Die docs-Zeilen bleiben unverändert stehen (Löschen erst nach Bestätigung).
-- Reihenfolgen: Tabellen ohne eigene Reihenfolge sortiert die App nach erstellt_am, daher je Zeile um 1 ms versetzt.

create function private.docs_einkaufsplan_gesperrt() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (tg_op <> 'DELETE' and new.app = 'einkaufsplan' and new.collection <> 'import')
    or (tg_op <> 'INSERT' and old.app = 'einkaufsplan' and old.collection <> 'import') then
    raise exception 'Bitte App neu laden';
  end if;
  return coalesce(new, old);
end $$;

create trigger docs_einkaufsplan_gesperrt
  before insert or update or delete on public.docs
  for each row execute function private.docs_einkaufsplan_gesperrt();

do $$
declare
  t0 timestamptz := now();
  e jsonb := (select data from public.docs where app = 'einkaufsplan' and collection = 'einstellungen' and id = 'einkauf');
begin
  -- Nährwerte und Rezepte
  insert into public.ek_naehrwerte (slug, name, kcal)
  select id, data->>'name', (data->>'kcal')::numeric
  from public.docs where app = 'einkaufsplan' and collection = 'naehrwerte';

  insert into public.ek_rezepte (slug, name, kurz, art, gang, kcal, minuten, portionen, quelle, merkmale,
    beilage_hinweis, phasen, tipps, beilagen, originale)
  select d.id, d.data->>'name', d.data->>'kurz', d.data->>'art', d.data->>'gang',
    round((d.data->>'kcal')::numeric)::int, round((d.data->>'minuten')::numeric)::int,
    round((d.data->>'portionen')::numeric)::int, d.data->>'quelle',
    coalesce((select array_agg(k order by k) from jsonb_each(d.data) j(k, v) where v = 'true'::jsonb), '{}'),
    d.data->>'beilageHinweis', coalesce(d.data->'phasen', '[]'), coalesce(d.data->'tipps', '[]'),
    coalesce(d.data->'beilagen', '[]'), coalesce(d.data->'originale', '[]')
  from public.docs d where d.app = 'einkaufsplan' and d.collection = 'rezepte';

  insert into public.ek_zutaten (rezept_id, pos, menge, text, g, naehrwert_id, optional)
  select r.id, z.i - 1, z.v->>'menge', z.v->>'text', (z.v->>'g')::numeric,
    (select n.id from public.ek_naehrwerte n where n.slug = z.v->>'nw'), coalesce((z.v->>'optional')::boolean, false)
  from public.docs d
  join public.ek_rezepte r on r.slug = d.id
  cross join lateral jsonb_array_elements(d.data->'zutaten') with ordinality z(v, i)
  where d.app = 'einkaufsplan' and d.collection = 'rezepte';

  insert into public.ek_bilder (rezept_id, asset, quelle, fokus_x, fokus_y)
  select r.id, d.data->>'asset', d.data->>'quelle',
    round((d.data->'fokus'->>'x')::numeric)::int, round((d.data->'fokus'->>'y')::numeric)::int
  from public.docs d join public.ek_rezepte r on r.slug = d.id
  where d.app = 'einkaufsplan' and d.collection = 'bilder';

  insert into public.ek_lieblinge (rezept_id, herz)
  select r.id, k::int
  from public.docs d join public.ek_rezepte r on r.slug = d.id
  cross join lateral jsonb_each(d.data) j(k, v)
  where d.app = 'einkaufsplan' and d.collection = 'lieblinge' and v = 'true'::jsonb;

  insert into public.ek_herzen (herz, person_id)
  select (v #>> '{}')::numeric::int, k::uuid
  from public.docs d cross join lateral jsonb_each(d.data) j(k, v)
  where d.app = 'einkaufsplan' and d.collection = 'einstellungen' and d.id = 'herzen';

  -- Logos, Merkmale, Einstellungen
  insert into public.ek_logos (kuerzel, name, farbe, svg, woerter, reihenfolge)
  select l->>'k', l->>'n', l->>'c', coalesce(l->>'logo', ''),
    coalesce((select array_agg(w) from jsonb_array_elements_text(coalesce(l->'w', '[]')) w), '{}'), i
  from public.docs d cross join lateral jsonb_array_elements(d.data->'liste') with ordinality x(l, i)
  where d.app = 'einkaufsplan' and d.collection = 'einstellungen' and d.id = 'logos';

  insert into public.ek_merkmale (feld, name, symbol, reihenfolge)
  select m->>'feld', m->>'name', coalesce(m->>'sym', ''), i
  from public.docs d cross join lateral jsonb_array_elements(d.data->'liste') with ordinality x(m, i)
  where d.app = 'einkaufsplan' and d.collection = 'einstellungen' and d.id = 'merkmale';

  insert into public.ek_einstellungen (schluessel, wert)
  select 'logo_defs', coalesce(data->>'defs', '') from public.docs
  where app = 'einkaufsplan' and collection = 'einstellungen' and id = 'logos'
  union all
  select 'regeln', coalesce(data->>'html', '') from public.docs
  where app = 'einkaufsplan' and collection = 'einstellungen' and id = 'regeln';

  -- Einkaufsliste und ihre Einstellungen
  insert into public.ek_eintraege (liste, name, menge, kategorie, logos, abgehakt, reihenfolge,
    rezept_id, rezept_name, personen, faellig)
  select d.data->>'list', d.data->>'name', coalesce(d.data->>'qty', ''), d.data->>'section',
    coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(d.data->'labels', '[]')) x), '{}'),
    coalesce((d.data->>'checked')::boolean, false), coalesce((d.data->>'order')::numeric, 0),
    (select r.id from public.ek_rezepte r where r.slug = d.data->>'rezept'), nullif(d.data->>'rezeptName', ''),
    nullif(round(nullif(d.data->>'pers', '')::numeric), 0)::int, nullif(d.data->>'due', '')::date
  from public.docs d where d.app = 'einkaufsplan' and d.collection = 'shopping';

  insert into public.ek_vorschlaege (kategorie, name, logos, reihenfolge, erstellt_am)
  select k.kat, n.name,
    coalesce((select array_agg(x) from jsonb_array_elements_text(e->'merkLb'->k.kat->lower(n.name)) x), '{}'),
    n.i, t0 + (k.ki * 1000 + n.i) * interval '1 ms'
  from jsonb_each(coalesce(e->'merk', '{}')) with ordinality k(kat, liste, ki)
  cross join lateral jsonb_array_elements_text(k.liste) with ordinality n(name, i);

  insert into public.ek_zuordnungen (kategorie, wort, fest, logos, erstellt_am)
  select k.kat, rtrim(w.wort, '!'), w.wort like '%!',
    coalesce((select array_agg(x) from jsonb_array_elements_text(e->'zuoLb'->k.kat->rtrim(w.wort, '!')) x), '{}'),
    t0 + (k.ki * 1000 + w.i) * interval '1 ms'
  from jsonb_each(coalesce(e->'kategorien', '{}')) with ordinality k(kat, liste, ki)
  cross join lateral jsonb_array_elements_text(k.liste) with ordinality w(wort, i);

  insert into public.ek_vorrat (wort, erstellt_am)
  select w, t0 + i * interval '1 ms' from jsonb_array_elements_text(coalesce(e->'vorrat', '[]')) with ordinality x(w, i);

  insert into public.ek_einheiten (wort, erstellt_am)
  select w, t0 + i * interval '1 ms' from jsonb_array_elements_text(coalesce(e->'einheiten', '[]')) with ordinality x(w, i);

  -- Wochenplan und Erfahrungen
  insert into public.ek_tage (datum, gericht, notiz, rezept_id, tags, joker, reihenfolge, bewertung, kommentar, info)
  select (d.data->>'date')::date, coalesce(d.data->>'dish', ''), coalesce(d.data->>'note', ''),
    (select r.id from public.ek_rezepte r where r.slug = d.data->>'recipe'),
    coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(d.data->'tags', '[]')) x), '{}'),
    coalesce((d.data->>'joker')::boolean, false), coalesce((d.data->>'order')::numeric, 0),
    d.data->>'rating', coalesce(d.data->>'comment', ''), d.data->>'info'
  from public.docs d where d.app = 'einkaufsplan' and d.collection = 'days';

  insert into public.ek_erfahrungen (kategorie, titel, text, bewertung, woche, reihenfolge, kat_reihenfolge)
  select data->>'kategorie', coalesce(data->>'titel', ''), coalesce(data->>'text', ''), data->>'bew',
    (data->>'woche')::int, coalesce((data->>'order')::numeric, 0), coalesce((data->>'catOrder')::numeric, 0)
  from public.docs where app = 'einkaufsplan' and collection = 'erfahrungen';

  -- Zählprobe: bricht ab (nichts wird übernommen), wenn etwas nicht zugeordnet werden konnte.
  if (select count(*) from public.docs where app = 'einkaufsplan' and collection = 'rezepte') <> (select count(*) from public.ek_rezepte)
    or (select count(*) from public.docs, jsonb_array_elements(data->'zutaten') z where app = 'einkaufsplan' and collection = 'rezepte' and z ? 'nw')
      <> (select count(*) from public.ek_zutaten where naehrwert_id is not null)
    or (select count(*) from public.docs where app = 'einkaufsplan' and collection = 'bilder') <> (select count(*) from public.ek_bilder)
    or (select count(*) from public.docs, jsonb_each(data) j where app = 'einkaufsplan' and collection = 'lieblinge' and j.value = 'true')
      <> (select count(*) from public.ek_lieblinge)
    or (select count(*) from public.docs where app = 'einkaufsplan' and collection = 'days' and coalesce(data->>'recipe', '') <> '')
      <> (select count(*) from public.ek_tage where rezept_id is not null)
    or (select count(*) from public.docs where app = 'einkaufsplan' and collection = 'shopping' and coalesce(data->>'rezept', '') <> '')
      <> (select count(*) from public.ek_eintraege where rezept_id is not null)
    or exists (select 1 from public.ek_rezepte r, unnest(r.merkmale) m where m not in (select feld from public.ek_merkmale))
  then
    raise exception 'Umzug: Zählprobe weicht ab';
  end if;
end $$;
