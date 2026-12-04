import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = fileURLToPath(new URL("..", import.meta.url));
/** @param {string} name */
const bin = (name) => join(wurzel, "node_modules", ".bin", name);
/** @type {[string, string, string[]][]} */
const SCHRITTE = [
  ["biome", bin("biome"), ["check", "."]],
  ["tsc", bin("tsc"), ["--noEmit", "-p", "."]],
  ["vitest", bin("vitest"), ["run", "--reporter=dot"]],
  ["pruefe-zeilen", process.execPath, ["tools/pruefe-zeilen.mjs"]],
  ["pruefe-css", process.execPath, ["tools/pruefe-css.mjs"]],
  ["jscpd", bin("jscpd"), ["--config", ".jscpd.json"]],
  ["pruefe-migrationen", process.execPath, ["tools/pruefe-migrationen.mjs"]],
  ["pruefe-privat", process.execPath, ["tools/pruefe-privat.mjs"]],
];
const MAX_ZEILEN = 40;

const start = Date.now();
for (const [name, befehl, argumente] of SCHRITTE) {
  const lauf = spawnSync(befehl, argumente, { cwd: wurzel, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (lauf.status !== 0) {
    const zeilen = [lauf.error?.message ?? "", lauf.stdout ?? "", lauf.stderr ?? ""].join("\n").trim().split("\n");
    console.log(`check rot bei ${name}`);
    console.log(zeilen.slice(0, MAX_ZEILEN - 1).join("\n"));
    process.exit(1);
  }
}
console.log(`check grün (${Math.round((Date.now() - start) / 1000)}s)`);
