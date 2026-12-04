// Bezeichner in Anführungszeichen und Dollar-Quoting außerhalb von Funktionskörpern fragen schon in `bereinige`.
const NAME = String.raw`(\w+(?:\.\w+)?)`;
const SPALTENNAME = String.raw`((?:\w+\.){1,2}\w+)`;
const ERLAUBT_MIT_ZIEL = [
  new RegExp(String.raw`^insert into ${NAME}`),
  new RegExp(String.raw`^create table (?:if not exists )?${NAME}`),
  new RegExp(String.raw`^comment on table ${NAME}`),
  new RegExp(String.raw`^create (?:unique )?index (?:concurrently )?(?:if not exists )?(?:\w+ )?on (?:only )?${NAME}`),
  new RegExp(String.raw`^create policy \w+ on ${NAME}`),
  new RegExp(String.raw`^create (?:or replace )?trigger \w+ (?:before|after|instead of) [a-z_, ]*? on ${NAME}`),
];
const SPERRLISTE =
  /^(?:set_config|setval|pg_reload_conf|pg_terminate_backend|pg_cancel_backend|lo_\w*|dblink\w*|pg_read_\w*|pg_write_\w*|pg_ls_\w*|pg_file_\w*|\w*copy\w*)$/;
// Gängige pg_catalog-Funktionen mit Unterstrich; andere Namen der Form `xxx_…` könnten Funktionen aus public sein.
const BEKANNTE_FUNKTIONEN =
  /^(?:jsonb?_\w+|to_\w+|array_\w+|regexp_\w+|current_\w+|char_length|split_part|string_agg|row_to_json|date_trunc|date_part|gen_random_uuid|generate_series|pg_typeof|string_to_array|row_number)$/;
const ERLAUBTE_SCHEMAS = ["public", "pg_catalog"];

/**
 * Entfernt Kommentare, ersetzt Zeichenketten durch `'§n'` (Index in `literale`) und `$tag$…$tag$` durch `$§n$`
 * (Index in `koerper`). Meldet in `unsicher`, was sich nicht sicher lesen lässt: Bezeichner in Anführungszeichen
 * und jedes `$`, das kein Dollar-Quote an einer Token-Grenze ist.
 * @param {string} sql
 * @returns {{ text: string, literale: string[], koerper: string[], unsicher: string | null }}
 */
export function bereinige(sql) {
  /** @type {string[]} */
  const literale = [];
  /** @type {string[]} */
  const koerper = [];
  let unsicher = null;
  let aus = "";
  let i = 0;
  while (i < sql.length) {
    const z = sql[i];
    const grenze = !/[\w$]/.test(sql[i - 1] ?? " ");
    const dollar = z === "$" && grenze ? /^\$(?:[A-Za-z_]\w*)?\$/.exec(sql.slice(i)) : null;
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
      unsicher = "Bezeichner in Anführungszeichen";
      return { text: aus, literale, koerper, unsicher };
    } else if (dollar) {
      const ende = sql.indexOf(dollar[0], i + dollar[0].length);
      koerper.push(sql.slice(i + dollar[0].length, ende < 0 ? sql.length : ende));
      aus += `$§${koerper.length - 1}$`;
      i = ende < 0 ? sql.length : ende + dollar[0].length;
    } else if (sql.startsWith("--", i)) {
      while (i < sql.length && sql[i] !== "\n") i++;
      aus += " ";
    } else if (sql.startsWith("/*", i)) {
      const ende = sql.indexOf("*/", i + 2);
      i = ende < 0 ? sql.length : ende + 2;
      aus += " ";
    } else {
      if (z === "$") unsicher = "Dollar-Quoting nur als Körper von create function";
      aus += z;
      i++;
    }
  }
  return { text: aus, literale, koerper, unsicher };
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
 * Funktionsaufrufe sind frei, wenn sie aus pg_catalog stammen oder das erlaubte Präfix tragen. Unqualifizierte und
 * public-Funktionen mit `xxx_`-Namen, die nicht zu den bekannten pg_catalog-Funktionen gehören, fragen
 * (z. B. docs_merge, kern_verlauf_an in anderer Form).
 * @param {string} s
 * @param {string[]} praefixe
 * @returns {string | null}
 */
function aufrufGrund(s, praefixe) {
  for (const [, name] of s.matchAll(/([a-z_][\w.]*)\s*\(/g)) {
    const teile = name.split(".");
    const basis = teile.at(-1) ?? "";
    if (teile.length > 1 && !ERLAUBTE_SCHEMAS.includes(teile[0])) return `ruft ${name}() aus einem anderen Schema auf`;
    if (SPERRLISTE.test(basis)) return `ruft ${name}() mit Nebenwirkung auf`;
    if (teile[0] === "pg_catalog" || BEKANNTE_FUNKTIONEN.test(basis)) continue;
    if (/^[a-z]+_/.test(basis) && !praefixe.some((p) => basis.startsWith(p))) {
      return `ruft ${name}() auf, das nicht zu den Präfixen der geänderten App gehört`;
    }
  }
  return null;
}

/**
 * @param {string} s
 * @param {string[]} praefixe
 * @returns {string | null}
 */
function selectGrund(s, praefixe) {
  if (/\binto\b/.test(s)) return "select … into legt eine Tabelle an";
  return aufrufGrund(s, praefixe);
}

/**
 * Eine Richtlinie muss auf angemeldete Personen und private.is_allowed() begrenzt sein.
 * @param {string} s
 * @returns {string | null}
 */
function richtlinienGrund(s) {
  if (/\bto\s+[a-z_, ]*\b(?:anon|public)\b(?![.\w])/.test(s)) return "Richtlinie für anon oder public";
  if (/\b(?:using|with check)\s*\(\s*true\s*\)/.test(s)) return "Richtlinie ohne Einschränkung (true)";
  if (!/private\.is_allowed\s*\(\s*\)/.test(s)) return "Richtlinie ohne private.is_allowed()";
  return null;
}

/**
 * Prüft eine `create function` im erlaubten Präfix samt Körper (jede Anweisung darin muss für sich frei sein).
 * @param {string} s
 * @param {{ literale: string[], koerper: string[] }} kontext
 * @param {string[]} praefixe
 * @returns {string | null}
 */
function funktionGrund(s, kontext, praefixe) {
  const kopf = new RegExp(String.raw`^create (?:or replace )?function ${NAME}\s*\(`).exec(s);
  const koerper = /\bas \$§(\d+)\$/.exec(s);
  const sprache = /\blanguage (\w+)/.exec(s);
  if (!kopf) return "Dollar-Quoting nur als Körper von create function";
  const ziel = zielGrund(kopf[1], praefixe);
  if (ziel) return ziel;
  if (!koerper || s.replace(/\$§\d+\$/, "").includes("$")) return "Funktionskörper nicht eindeutig lesbar";
  if (!sprache || !["sql", "plpgsql"].includes(sprache[1])) return "Funktion in einer Sprache, die nicht geprüft wird";
  const innen = gruende(kontext.koerper[Number(koerper[1])], praefixe, true);
  return innen.length ? `Funktionskörper: ${innen.join("; ")}` : null;
}

/**
 * Liefert den Grund zum Fragen oder null, wenn die Anweisung ohne Rückfrage laufen darf.
 * @param {string} s bereinigte, kleingeschriebene, zusammengefasste Anweisung
 * @param {{ literale: string[], koerper: string[] }} kontext
 * @param {string[]} praefixe
 * @returns {string | null}
 */
function pruefeAnweisung(s, kontext, praefixe) {
  const { literale } = kontext;
  if (/\b(?:drop|truncate)\b/.test(s)) {
    const ziel = /^truncate\s+(?:table\s+)?(?:only\s+)?(\S+)/.exec(s);
    return ziel ? `löscht endgültig alle Zeilen von ${zerlege(ziel[1]).objekt}` : dropGrund(s);
  }
  if (s.includes("$")) return funktionGrund(s, kontext, praefixe);
  const explain = /^explain\s*(\([^)]*\)|(?:(?:analy[sz]e|verbose)\s+)*)\s*([\s\S]*)$/.exec(s);
  if (explain) {
    return /analy[sz]e/.test(explain[1]) ? pruefeAnweisung(explain[2], kontext, praefixe) : null;
  }
  if (/^show\b/.test(s)) return null;
  if (/^select\b/.test(s)) {
    const verlauf = /^select kern_verlauf_an\s*\(\s*'§(\d+)'\s*\)$/.exec(s);
    const tabelle = verlauf ? literale[Number(verlauf[1])] : "";
    if (verlauf && tabelle.toLowerCase().startsWith("public.")) return zielGrund(tabelle, praefixe);
    return selectGrund(s, praefixe);
  }
  if (/^with\b/.test(s)) {
    if (!/\b(?:insert|update|delete)\b/.test(s)) return selectGrund(s, praefixe);
    return `ändert oder ${/\bdelete\b/.test(s) ? "löscht endgültig " : "überschreibt "}Daten innerhalb von with`;
  }
  const update = new RegExp(String.raw`^update (?:only )?${NAME}`).exec(s);
  if (update)
    return (
      zielGrund(update[1], praefixe) ?? whereGrund(s, zerlege(update[1]).objekt, "ändert") ?? aufrufGrund(s, praefixe)
    );
  const loeschen = new RegExp(String.raw`^delete from (?:only )?${NAME}`).exec(s);
  if (loeschen)
    return (
      zielGrund(loeschen[1], praefixe) ??
      whereGrund(s, zerlege(loeschen[1]).objekt, "löscht endgültig") ??
      aufrufGrund(s, praefixe)
    );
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
  if (/^create table [^(]*\bas\b/.test(s)) return "create table … as kopiert Daten in eine neue Tabelle";
  if (/^create (?:or replace )?function\b/.test(s)) return funktionGrund(s, kontext, praefixe);
  for (const muster of ERLAUBT_MIT_ZIEL) {
    const treffer = muster.exec(s);
    if (!treffer) continue;
    const ziel = zielGrund(treffer.at(-1) ?? "", praefixe);
    if (ziel || !/^(?:insert|create policy)/.test(s)) return ziel;
    return s.startsWith("insert") ? aufrufGrund(s, praefixe) : richtlinienGrund(s);
  }
  if (/^(?:grant|revoke)\b/.test(s)) return "ändert Rechte";
  if (/^do\b/.test(s)) return "führt einen do-Block aus";
  return `unbekannte Anweisung (${s.split(" ").slice(0, 3).join(" ")})`;
}

/**
 * @param {string} sql
 * @param {string[]} praefixe
 * @param {boolean} [imKoerper] Funktionskörper: begin/end, return, raise und Zuweisungen an new/old sind frei
 * @returns {string[]} Gründe zum Fragen
 */
function gruende(sql, praefixe, imKoerper = false) {
  const { text, literale, koerper, unsicher } = bereinige(sql);
  if (unsicher) return [unsicher];
  return text
    .split(";")
    .map((a) =>
      a
        .replace(/\s*\.\s*/g, ".")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase(),
    )
    .map((a) => (imKoerper ? a.replace(/^begin\b\s*/, "") : a))
    .filter((a) => a && !(imKoerper && (a === "end" || /^(?:return|raise|null)\b|^(?:new|old)\.\w+ :=/.test(a))))
    .map((a) => pruefeAnweisung(a, { literale, koerper }, praefixe))
    .filter((g) => g !== null);
}

/**
 * Entscheidet, ob ein SQL-Text vor der Ausführung bestätigt werden muss (Freigabeliste, Fragen ist der Standard).
 * @param {string} sql
 * @param {string[]} erlaubtePraefixe Tabellenpräfixe der gerade bearbeiteten Apps
 * @returns {{frage: boolean, grund: string}}
 */
export function entscheideSql(sql, erlaubtePraefixe) {
  const g = gruende(sql, erlaubtePraefixe);
  return { frage: g.length > 0, grund: g.join("; ") };
}
