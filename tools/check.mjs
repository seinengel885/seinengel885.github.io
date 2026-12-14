import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = fileURLToPath(new URL("..", import.meta.url));
/**
 * JS-Einstieg eines Pakets: läuft mit `node` auf jedem System, anders als die Shell-Skripte in `node_modules/.bin`.
 * @param {string} paket
 * @param {string} [name]
 */
const bin = (paket, name = paket) => {
  const ordner = join(wurzel, "node_modules", paket);
  return join(ordner, JSON.parse(readFileSync(join(ordner, "package.json"), "utf8")).bin[name]);
};
/** @type {[string, ...string[]][]} Name, dann die Argumente für `node` */
const SCHRITTE = [
  ["biome", bin("@biomejs/biome", "biome"), "check", "."],
  ["tsc", bin("typescript", "tsc"), "--noEmit", "-p", "."],
  ["vitest", bin("vitest"), "run", "--reporter=dot"],
  ["pruefe-zeilen", "tools/pruefe-zeilen.mjs"],
  ["pruefe-css", "tools/pruefe-css.mjs"],
  ["jscpd", bin("jscpd"), "--config", ".jscpd.json"],
  ["pruefe-migrationen", "tools/pruefe-migrationen.mjs"],
  ["pruefe-privat", "tools/pruefe-privat.mjs"],
];
const MAX_ZEILEN = 40;

const start = Date.now();
for (const [name, ...argumente] of SCHRITTE) {
  const lauf = spawnSync(process.execPath, argumente, { cwd: wurzel, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (lauf.status !== 0) {
    const zeilen = [lauf.error?.message ?? "", lauf.stdout ?? "", lauf.stderr ?? ""].join("\n").trim().split("\n");
    console.log(`check rot bei ${name}`);
    console.log(zeilen.slice(0, MAX_ZEILEN - 1).join("\n"));
    process.exit(1);
  }
}
console.log(`check grün (${Math.round((Date.now() - start) / 1000)}s)`);
