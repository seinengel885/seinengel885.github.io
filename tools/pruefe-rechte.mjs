import { ERSTE_VERSION, escRe, ohneKommentare } from "./sql-text.mjs";

const ERLAUBT = ["select", "insert", "update", "delete"];
// Grants auf diese Objektarten betreffen keine Tabellenrechte (z. B. `execute` auf Funktionen).
const KEINE_TABELLE =
  /^(?:function|procedure|routine|sequence|schema|database|domain|type|language|foreign|large|parameter|tablespace|all\s+(?:functions|procedures|routines|sequences)\b)/i;

const bezeichner = (/** @type {string} */ s) =>
  s
    .trim()
    .replace(/"/g, "")
    .replace(/^public\./i, "");
const liste = (/** @type {string} */ s) => s.split(",").map((x) => bezeichner(x).toLowerCase());

/**
 * Zerlegt die Rechte-Anweisungen (grant/revoke) einer bereinigten Migration; je Anweisung, nicht je Zeile.
 * @param {string} text
 */
function liesRechte(text) {
  /** @type {{ tabellen: string[], rollen: string[] }[]} */
  const revokes = [];
  /** @type {{ rechte: string[], tabellen: string[], rollen: string[], mitOption: boolean }[]} */
  const grants = [];
  for (const anweisung of text.split(";")) {
    const a = anweisung.replace(/\s+/g, " ").trim();
    const rv = a.match(
      /^revoke\s+all(?:\s+privileges)?\s+on\s+(?:table\s+)?(.+?)\s+from\s+(.+?)(?:\s+(?:cascade|restrict))?$/i,
    );
    if (rv) {
      revokes.push({ tabellen: liste(rv[1]), rollen: liste(rv[2]) });
      continue;
    }
    const g = a.match(/^grant\s+(.+?)\s+on\s+(.+?)\s+to\s+(.+?)(\s+with\s+grant\s+option)?(?:\s+granted\s+by\s+.+)?$/i);
    if (!g || KEINE_TABELLE.test(g[2])) continue;
    const rechte = g[1]
      .replace(/\([^)]*\)/g, "")
      .split(",")
      .map((r) => r.trim().toLowerCase());
    grants.push({
      rechte,
      tabellen: liste(g[2].replace(/^table\s+/i, "")),
      rollen: liste(g[3]),
      mitOption: Boolean(g[4]),
    });
  }
  return { revokes, grants };
}

/**
 * Prüft die Tabellenrechte über alle Migrationen: Supabase vergibt keine Standardrechte, daher braucht jede Tabelle
 * `revoke all … from anon, authenticated` und `grant select/insert/update/delete … to authenticated`
 * (oder „ohne Richtlinie“ und gar keinen grant). An `anon`/`public` darf nichts gehen; an `authenticated` nur
 * select, insert, update, delete und ohne `with grant option`.
 * @param {{ pfad: string, sql: string }[]} dateien
 * @returns {string[]}
 */
export function pruefeRechte(dateien) {
  const version = (/** @type {string} */ p) => Number(p.split("/").pop()?.match(/^\d+/)?.[0] ?? 0);
  const neu = dateien
    .filter((d) => version(d.pfad) >= ERSTE_VERSION)
    .map((d) => ({ pfad: d.pfad, text: ohneKommentare(d.sql) }));
  const alles = neu.map((d) => d.text).join("\n");
  const { revokes, grants } = liesRechte(alles);
  /** @type {string[]} */
  const meldungen = [];
  for (const g of grants) {
    const ziel = g.tabellen.join(", ");
    for (const r of g.rollen.filter((x) => x === "anon" || x === "public")) {
      meldungen.push(`grant an ${r} nicht erlaubt: ${ziel}`);
    }
    if (!g.rollen.includes("authenticated")) continue;
    const zuViel = g.rechte.filter((r) => !ERLAUBT.includes(r));
    if (zuViel.length) {
      meldungen.push(
        `grant an authenticated nur mit select, insert, update, delete (nicht: ${zuViel.join(", ")}): ${ziel}`,
      );
    }
    if (g.mitOption) meldungen.push(`grant an authenticated darf kein with grant option haben: ${ziel}`);
  }
  for (const d of neu) {
    for (const t of d.text.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?("?\w+"?)\s*\(/gi)) {
      const name = bezeichner(t[1]).toLowerCase();
      const hat = (/** @type {{ tabellen: string[], rollen: string[] }[]} */ l, /** @type {string} */ rolle) =>
        l.some((x) => x.tabellen.includes(name) && x.rollen.includes(rolle));
      const kommentar = alles.match(
        new RegExp(`comment\\s+on\\s+table\\s+(?:public\\.)?${escRe(name)}\\s+is\\s+'((?:[^']|'')*)'`, "i"),
      )?.[1];
      const ohneRichtlinie = kommentar?.includes("ohne Richtlinie") ?? false;
      const grantAuth = hat(grants, "authenticated");
      const m = (/** @type {string} */ s) => meldungen.push(`${d.pfad} ${name}: ${s}`);
      if (!hat(revokes, "anon") || !hat(revokes, "authenticated")) m("revoke all … from anon, authenticated fehlt");
      if (ohneRichtlinie && grantAuth) m("Tabelle „ohne Richtlinie“ darf keinen grant an authenticated haben");
      else if (!ohneRichtlinie && !grantAuth) m("grant … to authenticated fehlt");
    }
  }
  return meldungen;
}
