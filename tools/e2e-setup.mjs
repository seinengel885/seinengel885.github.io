import { execFileSync } from "node:child_process";
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ZIEL = "test-results/vorschau-ep";

/**
 * Baut die Vorschau des Einkaufsplaners für die E2E-Tests. Die Einkaufsliste lädt Module aus shared/js;
 * vorschau.mjs kopiert sie nicht, daher hier nachgereicht und die Pfade aufs Ziel gekürzt.
 */
export default function baueVorschau() {
  execFileSync("node", ["tools/vorschau.mjs", "einkaufsplaner", "einkaufsplan", ZIEL], { stdio: "inherit" });
  cpSync("shared/js", join(ZIEL, "shared", "js"), { recursive: true, filter: (p) => !p.endsWith(".test.js") });
  for (const [ordner, alt, neu] of [
    [ZIEL, "../shared/", "./shared/"],
    [join(ZIEL, "daten"), "../../shared/", "../shared/"],
  ])
    for (const n of readdirSync(ordner).filter((x) => x.endsWith(".js"))) {
      // Unit-Tests gehören nicht in die Vorschau (Vitest fände sonst die Kopie unter test-results).
      if (n.endsWith(".test.js")) {
        rmSync(join(ordner, n));
        continue;
      }
      writeFileSync(join(ordner, n), readFileSync(join(ordner, n), "utf8").replaceAll(alt, neu));
    }
}
