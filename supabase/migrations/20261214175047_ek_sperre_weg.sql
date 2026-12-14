-- Schreibsperre für den alten Einkaufsplaner in docs entfernen:
-- die alten Einträge sind gelöscht, alle Geräte laufen auf den ek_-Tabellen.
drop trigger if exists docs_einkaufsplan_gesperrt on public.docs;
drop function if exists private.docs_einkaufsplan_gesperrt();
