import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { dateiliste } from "./pruefe-dateien.mjs";

const tools = fileURLToPath(new URL(".", import.meta.url));
// Schlüsselmuster zusammengesetzt, damit diese Datei sich nicht selbst meldet.
const schluessel = `sb_${"secret"}_abcdefghijklmnop1234`;

// Beim Commit setzt Git GIT_INDEX_FILE (in Worktrees auch GIT_DIR): ohne dies träfen die Probe-Repos das echte.
for (const name of Object.keys(process.env)) if (name.startsWith("GIT_")) delete process.env[name];

/** Legt ein Git-Repo mit einer versionierten Datei an. */
function neuesRepo() {
  const wurzel = mkdtempSync(join(tmpdir(), "pd-"));
  const git = (/** @type {string[]} */ ...a) => execFileSync("git", ["-C", wurzel, ...a], { stdio: "ignore" });
  git("init", "-q");
  git("config", "user.email", "t@example.org");
  git("config", "user.name", "Probe");
  writeFileSync(join(wurzel, "alt.txt"), "alt\n");
  writeFileSync(join(wurzel, ".gitignore"), "ignoriert.txt\n");
  git("add", "-A");
  git("commit", "-q", "-m", "start");
  return wurzel;
}

describe("dateiliste", () => {
  it("nimmt versionierte und neue Dateien, ohne ignorierte und gelöschte", () => {
    const wurzel = neuesRepo();
    mkdirSync(join(wurzel, "neu"));
    writeFileSync(join(wurzel, "neu", "datei.txt"), "x");
    writeFileSync(join(wurzel, "ignoriert.txt"), "x");
    rmSync(join(wurzel, "alt.txt"));
    expect(dateiliste(wurzel).sort()).toEqual([".gitignore", "neu/datei.txt"]);
  });
});

describe("pruefe-privat mit unversionierten Dateien", () => {
  it("meldet ein Schlüsselmuster in einer neuen Datei", () => {
    const wurzel = neuesRepo();
    writeFileSync(join(wurzel, "neu.js"), `const k = "${schluessel}";\n`);
    const wortliste = join(wurzel, "..", "wortliste-probe.txt");
    writeFileSync(wortliste, "probewort\n");
    const lauf = spawnSync(process.execPath, [join(tools, "pruefe-privat.mjs")], {
      cwd: wurzel,
      encoding: "utf8",
      env: { ...process.env, CI: "", PRIVAT_WORTLISTE: wortliste },
    });
    expect(lauf.status).toBe(1);
    expect(lauf.stdout).toContain("neu.js:1 geheimer Schlüssel");
  });
  it("meldet einen Begriff im Dateipfad", () => {
    const wurzel = neuesRepo();
    writeFileSync(join(wurzel, "probewort-notiz.txt"), "harmlos\n");
    const wortliste = join(wurzel, "..", "wortliste-probe2.txt");
    writeFileSync(wortliste, "probewort\n");
    const lauf = spawnSync(process.execPath, [join(tools, "pruefe-privat.mjs")], {
      cwd: wurzel,
      encoding: "utf8",
      env: { ...process.env, CI: "", PRIVAT_WORTLISTE: wortliste },
    });
    expect(lauf.stdout).toContain("probewort-notiz.txt (Dateipfad) persönlicher Begriff");
  });
});
