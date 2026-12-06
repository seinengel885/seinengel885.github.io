/** @type {import('../shared/types/db.js').Database['public']['Tables']['vorlage_eintraege']['Row'][]} */
export const DEMO_EINTRAEGE = [
  {
    id: "demo-1",
    titel: "Probe-Eintrag mit Erinnerung",
    erledigt: false,
    erinnerung_um: "2027-01-15T08:30:00Z",
    erstellt_am: "2026-12-01T08:00:00Z",
    geaendert_am: "2026-12-01T08:00:00Z",
    geaendert_von: null,
  },
  {
    id: "demo-2",
    titel: "Probe-Eintrag ohne Zeit",
    erledigt: false,
    erinnerung_um: null,
    erstellt_am: "2026-12-02T08:00:00Z",
    geaendert_am: "2026-12-02T08:00:00Z",
    geaendert_von: null,
  },
  {
    id: "demo-3",
    titel: "Probe-Eintrag erledigt",
    erledigt: true,
    erinnerung_um: null,
    erstellt_am: "2026-12-03T08:00:00Z",
    geaendert_am: "2026-12-03T08:00:00Z",
    geaendert_von: null,
  },
];
