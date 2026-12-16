import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Beim Commit setzt Git GIT_INDEX_FILE (in Worktrees auch GIT_DIR): ohne dies träfen die Probe-Repos das echte.
for (const name of Object.keys(process.env)) if (name.startsWith("GIT_")) delete process.env[name];

const skript = fileURLToPath(new URL("pruefe-privat.mjs", import.meta.url));
const neutral = "t@users.noreply.github.com";

/** Legt ein Repo mit einem harmlosen Commit an; `commit` schreibt weitere. */
function probe() {
  const wurzel = mkdtempSync(join(tmpdir(), "pp-"));
  const git = (/** @type {string[]} */ ...a) =>
    execFileSync("git", ["-C", wurzel, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  git("init", "-q");
  git("config", "user.name", "Probe");
  git("config", "user.email", neutral);
  const commit = (/** @type {string} */ nachricht) => {
    git("add", "-A");
    git("commit", "-q", "--allow-empty", "-m", nachricht);
    return git("rev-parse", "HEAD");
  };
  commit("start");
  const wortliste = `${wurzel}.liste`;
  writeFileSync(wortliste, "probewort\n");
  /** Ruft die Prüfung so auf, wie es der pre-push-Hook tut. */
  const push = (/** @type {string} */ sha) =>
    spawnSync(process.execPath, [skript, "--push"], {
      cwd: wurzel,
      encoding: "utf8",
      input: `refs/heads/x ${sha} refs/heads/main ${"0".repeat(40)}\n`,
      env: { ...process.env, PRIVAT_WORTLISTE: wortliste },
    });
  return { wurzel, git, commit, push };
}

describe("Prüfung beim Push", () => {
  it("findet Inhalt, den ein späterer Commit wieder entfernt, auch auf einem anderen Zweig", () => {
    const p = probe();
    p.git("checkout", "-q", "-b", "neben");
    writeFileSync(join(p.wurzel, "a.txt"), "probewort\n");
    p.commit("dazu");
    rmSync(join(p.wurzel, "a.txt"));
    const sha = p.commit("weg");
    p.git("checkout", "-q", "-");
    const lauf = p.push(sha);
    expect(lauf.status).toBe(1);
    expect(lauf.stdout).toContain("a.txt");
  });
  it("meldet eine private Absenderadresse", () => {
    const p = probe();
    p.git("config", "user.email", "jemand@example.org");
    const lauf = p.push(p.commit("leer"));
    expect(lauf.status).toBe(1);
    expect(lauf.stdout).toContain("Mailadresse");
  });
  it("verlangt die neutrale Adresse nicht für schon Vorhandenes (CI prüft ältere Commits mit)", () => {
    const p = probe();
    p.git("config", "user.email", "jemand@example.org");
    p.commit("leer");
    const lauf = spawnSync(process.execPath, [skript], {
      cwd: p.wurzel,
      env: { ...process.env, PRIVAT_WORTLISTE: `${p.wurzel}.liste`, PRIVAT_BASIS: "HEAD~1" },
    });
    expect(lauf.status).toBe(0);
  });
  it("meldet einen Begriff im Autorennamen", () => {
    const p = probe();
    p.git("config", "user.name", "Probewort");
    expect(p.push(p.commit("leer")).status).toBe(1);
  });
  it("lässt saubere Commits durch", () => {
    const p = probe();
    writeFileSync(join(p.wurzel, "a.txt"), "harmlos\n");
    expect(p.push(p.commit("ok")).status).toBe(0);
  });
});
