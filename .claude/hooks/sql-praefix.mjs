import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const NAME = String.raw`((?:"?\w+"?\.)?"?\w+"?)`;
const ZIELE = [
  new RegExp(String.raw`^insert\s+into\s+${NAME}`, "i"),
  new RegExp(String.raw`^update\s+(?:only\s+)?${NAME}`, "i"),
  new RegExp(String.raw`^delete\s+from\s+(?:only\s+)?${NAME}`, "i"),
  new RegExp(String.raw`^alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${NAME}`, "i"),
  new RegExp(String.raw`^create\s+table\s+(?:if\s+not\s+exists\s+)?${NAME}`, "i"),
  new RegExp(String.raw`^drop\s+table\s+(?:if\s+exists\s+)?${NAME}`, "i"),
  new RegExp(String.raw`^truncate\s+(?:table\s+)?(?:only\s+)?${NAME}`, "i"),
  new RegExp(String.raw`^create\s+(?:or\s+replace\s+)?function\s+${NAME}`, "i"),
  new RegExp(String.raw`^create\s+(?:or\s+replace\s+)?trigger\s+[\s\S]*?\bon\s+${NAME}`, "i"),
  new RegExp(String.raw`^create\s+policy\s+[\s\S]*?\bon\s+${NAME}`, "i"),
];
const KOMMENTAR_TABELLE = /^comment\s+on\s+table\s+((?:"?\w+"?\.)?"?\w+"?)/i;
const KOMMENTAR_SPALTE = /^comment\s+on\s+column\s+((?:"?\w+"?\.){1,2}"?\w+"?)/i;

/** @param {string} name */
function zerlege(name) {
  const teile = name.replaceAll('"', "").toLowerCase().split(".");
  return { schema: teile.length > 1 ? teile[0] : "public", objekt: teile.at(-1) ?? "" };
}

/** @param {string} anweisung */
function findeZiel(anweisung) {
  const spalte = KOMMENTAR_SPALTE.exec(anweisung);
  if (spalte) return zerlege(spalte[1].replace(/\.[^.]+$/, ""));
  for (const muster of [KOMMENTAR_TABELLE, ...ZIELE]) {
    const treffer = muster.exec(anweisung);
    if (treffer) return zerlege(treffer[1]);
  }
  return null;
}

/**
 * @param {string} anweisung
 * @param {string} objekt
 */
function loeschgrund(anweisung, objekt) {
  if (/^drop\s+table/i.test(anweisung)) return `löscht endgültig die Tabelle ${objekt}`;
  if (/^alter\s+table[\s\S]*\bdrop\s+column\b/i.test(anweisung)) return `löscht endgültig eine Spalte von ${objekt}`;
  if (/^truncate/i.test(anweisung)) return `löscht endgültig alle Zeilen von ${objekt}`;
  if (/^delete\s+from/i.test(anweisung) && !/\bwhere\b/i.test(anweisung)) {
    return `löscht endgültig alle Zeilen von ${objekt} (kein where)`;
  }
  return null;
}

/**
 * @param {string} anweisung
 * @param {string[]} erlaubtePraefixe
 */
function pruefeAnweisung(anweisung, erlaubtePraefixe) {
  const ziel = findeZiel(anweisung);
  if (!ziel) return { frage: false, grund: "" };
  const name = ziel.schema === "public" ? ziel.objekt : `${ziel.schema}.${ziel.objekt}`;
  const loeschen = loeschgrund(anweisung, name);
  if (loeschen) return { frage: true, grund: loeschen };
  if (ziel.schema !== "public") return { frage: true, grund: `schreibt ins Schema ${ziel.schema} (${name})` };
  if (erlaubtePraefixe.some((p) => ziel.objekt.startsWith(p))) return { frage: false, grund: "" };
  return { frage: true, grund: `ändert ${name}, das nicht zu den Präfixen der geänderten App gehört` };
}

/**
 * Entscheidet, ob ein SQL-Text vor der Ausführung bestätigt werden muss.
 * @param {string} sql
 * @param {string[]} erlaubtePraefixe Tabellenpräfixe der gerade bearbeiteten Apps
 * @returns {{frage: boolean, grund: string}}
 */
export function entscheideSql(sql, erlaubtePraefixe) {
  const ohneKommentare = sql.replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ");
  const gruende = ohneKommentare
    .split(";")
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => pruefeAnweisung(a, erlaubtePraefixe))
    .filter((r) => r.frage)
    .map((r) => r.grund);
  return { frage: gruende.length > 0, grund: gruende.join("; ") };
}

/** @param {string[]} args */
function git(...args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}

function geaenderteOrdner() {
  const diff = git("diff", "--name-only", "origin/main...HEAD");
  const status = git("status", "--porcelain")
    .split("\n")
    .map((z) => z.slice(3).replace(/^.* -> /, ""));
  return new Set([...diff.split("\n"), ...status].filter((p) => p.includes("/")).map((p) => p.split("/")[0]));
}

function erlaubtePraefixe() {
  const praefixe = [];
  for (const ordner of geaenderteOrdner()) {
    const datei = `${ordner}/app.json`;
    if (!existsSync(datei)) continue;
    try {
      const { praefix } = JSON.parse(readFileSync(datei, "utf8"));
      if (typeof praefix === "string" && praefix) praefixe.push(praefix);
    } catch {
      /* unlesbare app.json: kein Präfix */
    }
  }
  return praefixe;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  /** @type {{tool_input?: {query?: unknown}}} */
  let eingabe = {};
  try {
    eingabe = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    /* keine Eingabe */
  }
  const sql = eingabe?.tool_input?.query;
  if (typeof sql === "string") {
    const { frage, grund } = entscheideSql(sql, erlaubtePraefixe());
    if (frage) {
      const hookSpecificOutput = {
        hookEventName: "PreToolUse",
        permissionDecision: "ask",
        permissionDecisionReason: grund,
      };
      console.log(JSON.stringify({ hookSpecificOutput }));
    }
  }
}
