import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dateiliste } from "./pruefe-dateien.mjs";

const ERSTE_VERSION = 20261204000000;
const SNAKE = /^[a-z][a-z0-9_]*$/;
const POLITIK = "(select private.is_allowed())";

const PFLICHT = {
  id: /^uuid primary key default gen_random_uuid\(\)$/,
  erstellt_am: /^timestamptz not null default now\(\)$/,
  geaendert_am: /^timestamptz not null default now\(\)$/,
  geaendert_von: /^uuid default auth\.uid\(\)$/,
};

/** Blendet Kommentare aus (Zeilen bleiben erhalten); Zeichenketten bleiben unberührt. */
function ohneKommentare(/** @type {string} */ sql) {
  let aus = "";
  for (let i = 0; i < sql.length; i++) {
    if (sql[i] === "'") {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1;
      aus += sql.slice(i, j + 1);
      i = j;
    } else if (sql.startsWith("--", i)) {
      while (i < sql.length && sql[i] !== "\n") i++;
      aus += "\n";
    } else if (sql.startsWith("/*", i)) {
      const ende = sql.indexOf("*/", i + 2);
      const stueck = sql.slice(i, ende < 0 ? sql.length : ende + 2);
      aus += stueck.replace(/[^\n]/g, " ");
      i += stueck.length - 1;
    } else aus += sql[i];
  }
  return aus;
}

/** Teilt an Kommas der obersten Klammerebene. */
function obersteTeile(/** @type {string} */ s) {
  const teile = [];
  let tiefe = 0;
  let start = 0;
  let inText = false;
  for (let i = 0; i < s.length; i++) {
    const z = s[i];
    if (z === "'") inText = !inText;
    else if (!inText && z === "(") tiefe++;
    else if (!inText && z === ")") tiefe--;
    else if (!inText && z === "," && tiefe === 0) {
      teile.push(s.slice(start, i));
      start = i + 1;
    }
  }
  teile.push(s.slice(start));
  return teile.map((t) => t.trim()).filter(Boolean);
}

/** Findet den Klammerkörper ab der öffnenden Klammer an Position `von`. */
function klammerKoerper(/** @type {string} */ s, /** @type {number} */ von) {
  let tiefe = 0;
  for (let i = von; i < s.length; i++) {
    if (s[i] === "(") tiefe++;
    else if (s[i] === ")" && --tiefe === 0) return s.slice(von + 1, i);
  }
  return s.slice(von + 1);
}

const flach = (/** @type {string} */ s) => s.replace(/\s+/g, " ").trim().toLowerCase();
const escRe = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Zerlegt Spalten- und Fremdschlüsselteile (aus create table oder alter table … add).
 * @param {string[]} teile
 */
function liesTeile(teile) {
  /** @type {{ name: string, def: string }[]} */
  const spalten = [];
  /** @type {{ spalten: string[], def: string }[]} */
  const fremd = [];
  for (const teil of teile) {
    const fk = teil.match(/^(?:constraint\s+\S+\s+)?foreign\s+key\s*\(([^)]*)\)\s*(references[\s\S]*)$/i);
    if (fk) fremd.push({ spalten: fk[1].split(",").map((s) => s.trim()), def: fk[2] });
    else if (!/^(?:constraint|primary|unique|check|exclude|like)\b/i.test(teil)) {
      const [, spalte, def] = teil.match(/^("?\w+"?)\s+([\s\S]*)$/) ?? [];
      if (!spalte) continue;
      spalten.push({ name: spalte, def: flach(def) });
      const ref = def.match(/references[\s\S]*$/i);
      if (ref) fremd.push({ spalten: [spalte], def: ref[0] });
    }
  }
  return { spalten, fremd };
}

/**
 * Prüft Spalten und Fremdschlüssel einer Tabelle; `melde` schreibt die Meldung.
 * @param {{ spalten: { name: string, def: string }[], fremd: { spalten: string[], def: string }[] }} teile
 * @param {string} tab Regex-Ausdruck für den Tabellennamen
 * @param {string} text bereinigte Migration
 * @param {(m: string) => void} melde
 */
function pruefeSpaltenUndSchluessel({ spalten, fremd }, tab, text, melde) {
  for (const s of spalten) {
    if (!SNAKE.test(s.name)) melde(`Bezeichner nicht snake_case: ${s.name}`);
    if (/^timestamp\b(?!\s*tz|\s+with\s+time\s+zone)/.test(s.def)) melde(`timestamp ohne Zeitzone: ${s.name}`);
    const k = text.match(
      new RegExp(`comment\\s+on\\s+column\\s+${tab}\\.${escRe(s.name)}\\s+is\\s+'((?:[^']|'')*)'`, "i"),
    )?.[1];
    if (k === undefined) melde(`Spaltenkommentar fehlt: ${s.name}`);
    else if (/^jsonb\b/.test(s.def) && !k.includes("jsonb:"))
      melde(`jsonb-Spalte ohne "jsonb:" im Kommentar: ${s.name}`);
  }
  for (const f of fremd) {
    const kopf = f.spalten[0];
    if (!/on\s+delete/i.test(f.def)) melde(`Fremdschlüssel ohne on delete: ${kopf}`);
    const index = new RegExp(
      `create\\s+(?:unique\\s+)?index\\b[^;]*?\\bon\\s+${tab}\\s*(?:using\\s+\\w+\\s*)?\\(\\s*${escRe(kopf)}\\b`,
      "i",
    );
    if (!index.test(text)) melde(`Fremdschlüssel ohne Index: ${kopf}`);
  }
}

/**
 * Prüft jede `create policy`: using und (bei all/insert/update) with check müssen `private.is_allowed()` enthalten, ohne `or`.
 * @param {string} text bereinigte Migration
 * @param {(m: string, index: number) => void} melde
 */
function pruefeRichtlinien(text, melde) {
  for (const p of text.matchAll(/create\s+policy\s+("[^"]*"|\w+)\s+on\s+[\w."]+([^;]*)/gi)) {
    const rest = p[2];
    const art = rest.match(/\bfor\s+(all|select|insert|update|delete)\b/i)?.[1].toLowerCase() ?? "all";
    const klausel = (/** @type {RegExp} */ re) => {
      const i = rest.search(re);
      return i < 0 ? null : klammerKoerper(rest, rest.indexOf("(", i));
    };
    const pruefe = (/** @type {string} */ name, /** @type {string | null} */ body) => {
      if (body === null || !flach(body).includes(POLITIK) || /\bor\b/i.test(body)) {
        melde(`Richtlinie ${p[1]}: ${name} ohne ${POLITIK} (oder mit "or")`, p.index ?? 0);
      }
    };
    if (art !== "insert") pruefe("using", klausel(/\busing\s*\(/i));
    if (["all", "insert", "update"].includes(art)) pruefe("with check", klausel(/\bwith\s+check\s*\(/i));
  }
}

/**
 * Prüft die Migration auf die Regeln des App-Fundaments (nur Tabellen im Schema public).
 * @param {string} pfad
 * @param {string} sql
 * @param {string[]} praefixe erlaubte Tabellenpräfixe zusätzlich zu `kern_`
 * @returns {string[]}
 */
export function pruefeMigration(pfad, sql, praefixe) {
  const version = Number(pfad.split("/").pop()?.match(/^\d+/)?.[0] ?? 0);
  if (version < ERSTE_VERSION) return [];
  const text = ohneKommentare(sql);
  const erlaubt = ["kern_", ...praefixe];
  /** @type {string[]} */
  const meldungen = [];

  for (const t of text.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?("?\w+"?)\s*\(/gi)) {
    const name = t[1];
    const zeile = text.slice(0, t.index).split("\n").length;
    const melde = (/** @type {string} */ m) => meldungen.push(`${pfad}:${zeile} ${name}: ${m}`);
    const tab = `(?:public\\.)?${escRe(name)}`;
    const koerper = klammerKoerper(text, (t.index ?? 0) + t[0].length - 1);

    const tabKommentar = text.match(new RegExp(`comment\\s+on\\s+table\\s+${tab}\\s+is\\s+'((?:[^']|'')*)'`, "i"))?.[1];
    const protokoll = tabKommentar?.startsWith("Protokoll:") ?? false;
    if (tabKommentar === undefined) melde("Tabellenkommentar fehlt");

    if (!erlaubt.some((p) => name.startsWith(p))) melde(`Präfix fehlt (erlaubt: ${erlaubt.join(", ")})`);
    if (!SNAKE.test(name)) melde(`Bezeichner nicht snake_case: ${name}`);

    const teile = liesTeile(obersteTeile(koerper));
    const { spalten } = teile;

    for (const pflicht of protokoll ? ["id", "erstellt_am"] : Object.keys(PFLICHT)) {
      const s = spalten.find((x) => x.name === pflicht);
      if (!s || !PFLICHT[/** @type {keyof typeof PFLICHT} */ (pflicht)].test(s.def)) {
        melde(`Pflichtspalte fehlt oder weicht ab: ${pflicht}`);
      }
    }

    pruefeSpaltenUndSchluessel(teile, tab, text, melde);

    if (!new RegExp(`alter\\s+table\\s+${tab}\\s+enable\\s+row\\s+level\\s+security`, "i").test(text)) {
      melde("enable row level security fehlt");
    }

    const richtlinien = text
      .split(";")
      .filter((a) => new RegExp(`^\\s*create\\s+policy\\b[^;]*?\\son\\s+${tab}\\s`, "i").test(`${a} `));
    if (richtlinien.length === 0) {
      if (!tabKommentar?.includes("ohne Richtlinie:")) melde("Richtlinie fehlt");
    }

    if (!protokoll && !new RegExp(`kern_verlauf_an\\s*\\(\\s*'${tab}'`, "i").test(text)) melde("kern_verlauf_an fehlt");
  }
  pruefeRichtlinien(text, (m, index) => meldungen.push(`${pfad}:${text.slice(0, index).split("\n").length} ${m}`));
  for (const a of text.matchAll(
    /alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?("?\w+"?)\s+(add\b[^;]*)/gi,
  )) {
    const name = a[1];
    const zeile = text.slice(0, a.index).split("\n").length;
    const teile = obersteTeile(a[2])
      .map((t) => t.replace(/^add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?/i, ""))
      .filter((t) => !/^(?:constraint|primary|unique|check|exclude)\b/i.test(t) || /foreign\s+key/i.test(t));
    pruefeSpaltenUndSchluessel(liesTeile(teile), `(?:public\\.)?${escRe(name)}`, text, (m) =>
      meldungen.push(`${pfad}:${zeile} ${name}: ${m}`),
    );
  }
  return meldungen;
}

/**
 * Prüft die Tabellenrechte über alle Migrationen: Supabase vergibt keine Standardrechte, daher braucht jede Tabelle
 * `revoke all … from anon, authenticated` und `grant … to authenticated` (oder „ohne Richtlinie“ und gar keinen grant).
 * @param {{ pfad: string, sql: string }[]} dateien
 * @returns {string[]}
 */
export function pruefeRechte(dateien) {
  const version = (/** @type {string} */ p) => Number(p.split("/").pop()?.match(/^\d+/)?.[0] ?? 0);
  const neu = dateien
    .filter((d) => version(d.pfad) >= ERSTE_VERSION)
    .map((d) => ({ pfad: d.pfad, text: ohneKommentare(d.sql) }));
  const alles = neu.map((d) => d.text).join("\n");
  const bezeichner = (/** @type {string} */ s) =>
    s
      .trim()
      .replace(/^public\./i, "")
      .replace(/"/g, "");
  const ziele = (/** @type {RegExp} */ re) =>
    [...alles.matchAll(re)].map((m) => ({
      tabellen: m[1].split(",").map(bezeichner),
      rollen: m[2].split(",").map((r) => r.trim().toLowerCase()),
    }));
  const revokes = ziele(/revoke\s+all(?:\s+privileges)?\s+on\s+(?:table\s+)?([^;]*?)\s+from\s+([^;]*)/gi);
  const grants = ziele(/grant\s+(?!.*\bon\s+function\b)[^;]*?\bon\s+(?:table\s+)?([^;]*?)\s+to\s+([^;]*)/gi);
  /** @type {string[]} */
  const meldungen = [];
  for (const g of grants) {
    for (const r of g.rollen.filter((x) => x === "anon" || x === "public")) {
      meldungen.push(`grant an ${r} nicht erlaubt: ${g.tabellen.join(", ")}`);
    }
  }
  for (const d of neu) {
    for (const t of d.text.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?("?\w+"?)\s*\(/gi)) {
      const name = bezeichner(t[1]);
      const hat = (/** @type {{ tabellen: string[], rollen: string[] }[]} */ liste, /** @type {string} */ rolle) =>
        liste.some((x) => x.tabellen.includes(name) && x.rollen.includes(rolle));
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dateien = dateiliste();
  const praefixe = dateien
    .filter((p) => p.endsWith("/app.json"))
    .map((p) => JSON.parse(readFileSync(p, "utf8")).praefix)
    .filter(Boolean);
  const migrationen = dateien
    .filter((p) => /^supabase\/migrations\/.+\.sql$/.test(p))
    .map((p) => ({ pfad: p, sql: readFileSync(p, "utf8") }));
  const meldungen = [
    ...migrationen.flatMap((m) => pruefeMigration(m.pfad, m.sql, praefixe)),
    ...pruefeRechte(migrationen),
  ];
  if (meldungen.length) {
    console.log(meldungen.join("\n"));
    process.exitCode = 1;
  }
}
