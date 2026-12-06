-- Rechte für vorlage_eintraege: Supabase vergibt bei neuen Tabellen keine Tabellenrechte mehr automatisch.
-- Nur angemeldete Nutzer (RLS über private.is_allowed()); anon und service_role ohne Tabellenrechte.

revoke all on public.vorlage_eintraege from anon, authenticated, service_role;
grant select, insert, update, delete on public.vorlage_eintraege to authenticated;
