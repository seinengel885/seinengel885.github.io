/** Reine Logik der Vorlage-App (ohne DOM): Prüfung, Sortierung, Zeitanzeige. */

/** @typedef {import("../shared/types/db.js").Database["public"]["Tables"]["vorlage_eintraege"]["Row"]} Eintrag */

const ZONE = "Europe/Berlin";
const TITEL_MAX = 200;

/**
 * Prüft einen Eintrag vor dem Speichern.
 * @param {{ titel: string, erinnerung_um?: string | null }} w
 * @param {Date} jetzt
 * @param {string | null} [bisher] gespeicherte Erinnerung beim Bearbeiten; unverändert darf sie vergangen sein
 * @returns {string | null} Fehlermeldung oder null
 */
export function pruefeEintrag(w, jetzt, bisher = null) {
  const titel = w.titel.trim();
  if (titel.length === 0) return "Bitte einen Titel eingeben.";
  if ([...titel].length > TITEL_MAX) return `Der Titel ist zu lang (höchstens ${TITEL_MAX} Zeichen).`;
  const unveraendert = bisher != null && w.erinnerung_um != null && Date.parse(w.erinnerung_um) === Date.parse(bisher);
  if (w.erinnerung_um && !unveraendert && new Date(w.erinnerung_um) < jetzt)
    return "Die Erinnerung liegt in der Vergangenheit.";
  return null;
}

/**
 * Sortiert: offen vor erledigt, dann Erinnerung aufsteigend (ohne Zeit zuletzt), dann Anlagezeit.
 * @template {{ erledigt?: boolean | null, erinnerung_um?: string | null, erstellt_am?: string }} Z
 * @param {Z[]} zeilen
 * @returns {Z[]} neue Liste
 */
export function sortiere(zeilen) {
  const zeit = (/** @type {string | null | undefined} */ s) => (s ? Date.parse(s) : Number.POSITIVE_INFINITY);
  return [...zeilen].sort(
    (a, b) =>
      Number(!!a.erledigt) - Number(!!b.erledigt) ||
      (zeit(a.erinnerung_um) === zeit(b.erinnerung_um) ? 0 : zeit(a.erinnerung_um) < zeit(b.erinnerung_um) ? -1 : 1) ||
      zeit(a.erstellt_am) - zeit(b.erstellt_am) ||
      0,
  );
}

/** @param {Date} d @param {Intl.DateTimeFormatOptions} o */
const teile = (d, o) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("de-DE", { timeZone: ZONE, ...o }).formatToParts(d).map((t) => [t.type, t.value]),
  );

/** @param {Date} d Kalendertag in Berlin als fortlaufende Tageszahl */
function tagesZahl(d) {
  const t = teile(d, { year: "numeric", month: "numeric", day: "numeric" });
  return Date.UTC(Number(t.year), Number(t.month) - 1, Number(t.day)) / 86400000;
}

/**
 * Zeigt eine Zeit kurz an: „heute 14:30“, „morgen 08:00“, sonst „Fr 06.12. 09:00“ (Europe/Berlin).
 * @param {string} iso
 * @param {Date} jetzt
 * @returns {string}
 */
export function zeitText(iso, jetzt) {
  const d = new Date(iso);
  const uhr = new Intl.DateTimeFormat("de-DE", {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
  const diff = tagesZahl(d) - tagesZahl(jetzt);
  if (diff === 0) return `heute ${uhr}`;
  if (diff === 1) return `morgen ${uhr}`;
  const t = teile(d, { weekday: "short", day: "2-digit", month: "2-digit" });
  return `${t.weekday.replace(".", "")} ${t.day}.${t.month}. ${uhr}`;
}
