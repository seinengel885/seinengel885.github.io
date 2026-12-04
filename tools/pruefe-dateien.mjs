import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Alle Dateien, die in den Commit gehen können: versioniert oder neu (nicht ignoriert); gelöschte entfallen.
 * @param {string} [wurzel] Repo-Ordner (Standard: aktueller Ordner)
 * @returns {string[]}
 */
export function dateiliste(wurzel = ".") {
  const ausgabe = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: wurzel,
    encoding: "utf8",
    maxBuffer: 1 << 28,
  });
  return [...new Set(ausgabe.split("\0"))].filter((p) => p && existsSync(join(wurzel, p)));
}
