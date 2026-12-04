import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { entscheideSql } from "./sql-analyse.mjs";

export { entscheideSql };

const WURZEL = process.env.CLAUDE_PROJECT_DIR || process.cwd();

/** @param {string[]} args */
function git(...args) {
  try {
    return execFileSync("git", ["-C", WURZEL, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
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
    const datei = join(WURZEL, ordner, "app.json");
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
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
