const NAME = String.raw`((?:"[^"]+"|\w+)(?:\.(?:"[^"]+"|\w+))?)`;
const SPALTENNAME = String.raw`((?:(?:"[^"]+"|\w+)\.){1,2}(?:"[^"]+"|\w+))`;
const ERLAUBT_MIT_ZIEL = [
  new RegExp(String.raw`^insert into ${NAME}`),
  new RegExp(String.raw`^create table (?:if not exists )?${NAME}`),
  new RegExp(String.raw`^comment on table ${NAME}`),
  new RegExp(
    String.raw`^create (?:unique )?index (?:concurrently )?(?:if not exists )?(?:${NAME} )?on (?:only )?${NAME}`,
  ),
  new RegExp(String.raw`^create policy [\s\S]*? on ${NAME}`),
  new RegExp(String.raw`^create (?:or replace )?function ${NAME}`),
  new RegExp(String.raw`^create (?:or replace )?trigger [\s\S]*? on ${NAME}`),
];
const GEFAEHRLICHE_FUNKTIONEN =
  /\b(?:pg_terminate_backend|pg_cancel_backend|pg_read_file|pg_read_binary_file|pg_ls_dir|lo_import|lo_export|set_config|dblink\w*)\s*\(/;

/**
 * Entfernt Kommentare und ersetzt Zeichenketten durch `'§n'` (n = Index in `literale`), `$tag$…$tag$` durch `$$`.
 * @param {string} sql
 * @returns {{ text: string, literale: string[] }}
 */
export function bereinige(sql) {
  /** @type {string[]} */
  const literale = [];
  let aus = "";
  let i = 0;
  while (i < sql.length) {
    const z = sql[i];
    const dollar = z === "$" ? /^\$(?:[A-Za-z_]\w*)?\$/.exec(sql.slice(i)) : null;
    if (z === "'") {
      const roh = /^[eE]$/.test(sql[i - 1] ?? "") && !/\w/.test(sql[i - 2] ?? " ");
      let j = i + 1;
      while (j < sql.length) {
        if (roh && sql[j] === "\\") j += 2;
        else if (sql[j] === "'" && sql[j + 1] === "'") j += 2;
        else if (sql[j] === "'") break;
        else j++;
      }
      literale.push(sql.slice(i + 1, j));
      aus += `'§${literale.length - 1}'`;
      i = j + 1;
    } else if (z === '"') {
      const ende = sql.indexOf('"', i + 1);
      const j = ende < 0 ? sql.length : ende + 1;
      aus += sql.slice(i, j);
      i = j;
    } else if (dollar) {
      const ende = sql.indexOf(dollar[0], i + dollar[0].length);
      aus += "$$";
      i = ende < 0 ? sql.length : ende + dollar[0].length;
    } else if (sql.startsWith("--", i)) {
      while (i < sql.length && sql[i] !== "\n") i++;
      aus += " ";
    } else if (sql.startsWith("/*", i)) {
      const ende = sql.indexOf("*/", i + 2);
      i = ende < 0 ? sql.length : ende + 2;
      aus += " ";
    } else {
      aus += z;
      i++;
    }
  }
  return { text: aus, literale };
}

/** @param {string} name */
function zerlege(name) {
  const teile = name.replaceAll('"', "").toLowerCase().split(".");
  return { schema: teile.length > 1 ? teile[0] : "public", objekt: teile.at(-1) ?? "" };
}

/**
 * @param {string} name
 * @param {string[]} praefixe
 * @returns {string | null} Grund zum Fragen
 */
function zielGrund(name, praefixe) {
  const { schema, objekt } = zerlege(name);
  const voll = schema === "public" ? objekt : `${schema}.${objekt}`;
  if (schema !== "public") return `schreibt ins Schema ${schema} (${voll})`;
  if (praefixe.some((p) => objekt.startsWith(p))) return null;
  return `ändert ${voll}, das nicht zu den Präfixen der geänderten App gehört`;
}

/** Findet die Bedingung nach dem obersten `where` (Klammertiefe 0). */
function obersteBedingung(/** @type {string} */ s) {
  let tiefe = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") tiefe++;
    else if (s[i] === ")") tiefe--;
    else if (tiefe === 0 && /^where\b/.test(s.slice(i)) && !/\w/.test(s[i - 1] ?? " ")) {
      return s
        .slice(i + 5)
        .replace(/\breturning\b[\s\S]*$/, "")
        .trim();
    }
  }
  return null;
}

const ALLES_TRIFFT = /^\(*\s*(?:true|1\s*=\s*1)\s*\)*$/;
const ODER_ALLES = /\bor\s+\(*\s*(?:true|1\s*=\s*1)\b/;

/**
 * @param {string} s
 * @param {string} name
 * @param {string} verb
 */
function whereGrund(s, name, verb) {
  const bedingung = obersteBedingung(s);
  if (bedingung === null) return `${verb} alle Zeilen von ${name} (kein where)`;
  if (ALLES_TRIFFT.test(bedingung) || ODER_ALLES.test(bedingung))
    return `${verb} alle Zeilen von ${name} (where trifft immer zu)`;
  return null;
}

/** Namen der Zeile `drop <art> [if exists] <name>` für die Meldung. */
function dropGrund(/** @type {string} */ s) {
  const m = /\bdrop\s+(?:column\s+)?(?:if exists\s+)?([\w"]+(?:\s+[\w".]+)?)/.exec(s);
  return `löscht endgültig (${m ? `drop ${m[1]}` : "drop"})`;
}

/**
 * Liefert den Grund zum Fragen oder null, wenn die Anweisung ohne Rückfrage laufen darf.
 * @param {string} s bereinigte, kleingeschriebene, zusammengefasste Anweisung
 * @param {string[]} literale
 * @param {string[]} praefixe
 * @returns {string | null}
 */
function pruefeAnweisung(s, literale, praefixe) {
  if (/\b(?:drop|truncate)\b/.test(s)) {
    const ziel = /^truncate\s+(?:table\s+)?(?:only\s+)?(\S+)/.exec(s);
    return ziel ? `löscht endgültig alle Zeilen von ${zerlege(ziel[1]).objekt}` : dropGrund(s);
  }
  if (/^(?:select|show)\b/.test(s) || /^explain\b/.test(s)) {
    const verlauf = /^select (?:public\.)?kern_verlauf_an\s*\(\s*'§(\d+)'\s*(?:,[^()]*)?\)$/.exec(s);
    if (verlauf) return zielGrund(literale[Number(verlauf[1])] ?? "", praefixe);
    if (/^explain\b[\s\S]*\banalyze\b/.test(s)) return "führt die Anweisung mit explain analyze wirklich aus";
    if (/^select\b[\s\S]*\binto\b/.test(s)) return "select … into legt eine Tabelle an";
    if (GEFAEHRLICHE_FUNKTIONEN.test(s)) return "ruft eine Funktion mit Nebenwirkung auf";
    return null;
  }
  if (/^with\b/.test(s) && /\b(?:insert|update|delete)\b/.test(s)) {
    return `ändert oder ${/\bdelete\b/.test(s) ? "löscht endgültig " : "überschreibt "}Daten innerhalb von with`;
  }
  const update = new RegExp(String.raw`^update (?:only )?${NAME}`).exec(s);
  if (update) return zielGrund(update[1], praefixe) ?? whereGrund(s, zerlege(update[1]).objekt, "ändert");
  const loeschen = new RegExp(String.raw`^delete from (?:only )?${NAME}`).exec(s);
  if (loeschen)
    return zielGrund(loeschen[1], praefixe) ?? whereGrund(s, zerlege(loeschen[1]).objekt, "löscht endgültig");
  const aendern = new RegExp(String.raw`^alter table (?:if exists )?(?:only )?${NAME}\s+([\s\S]*)$`).exec(s);
  if (aendern) {
    const nurAdd = aendern[2]
      .split(/,(?![^(]*\))/)
      .every((t) => /^\s*(?:add\b|(?:enable|force) row level security\s*$)/.test(t));
    return (
      zielGrund(aendern[1], praefixe) ?? (nurAdd ? null : "ändert eine Tabelle über add und row level security hinaus")
    );
  }
  const spalte = new RegExp(String.raw`^comment on column ${SPALTENNAME}`).exec(s);
  if (spalte) return zielGrund(spalte[1].replace(/\.[^.]+$/, ""), praefixe);
  for (const muster of ERLAUBT_MIT_ZIEL) {
    const treffer = muster.exec(s);
    if (treffer) return zielGrund(treffer.at(-1) ?? "", praefixe);
  }
  if (/^(?:grant|revoke)\b/.test(s)) return "ändert Rechte";
  if (/^do\b/.test(s)) return "führt einen do-Block aus";
  return `unbekannte Anweisung (${s.split(" ").slice(0, 3).join(" ")})`;
}

/**
 * Entscheidet, ob ein SQL-Text vor der Ausführung bestätigt werden muss (Freigabeliste, Fragen ist der Standard).
 * @param {string} sql
 * @param {string[]} erlaubtePraefixe Tabellenpräfixe der gerade bearbeiteten Apps
 * @returns {{frage: boolean, grund: string}}
 */
export function entscheideSql(sql, erlaubtePraefixe) {
  const { text, literale } = bereinige(sql);
  const gruende = text
    .split(";")
    .map((a) => a.replace(/\s+/g, " ").trim().toLowerCase())
    .filter(Boolean)
    .map((a) => pruefeAnweisung(a, literale, erlaubtePraefixe))
    .filter((g) => g !== null);
  return { frage: gruende.length > 0, grund: gruende.join("; ") };
}
