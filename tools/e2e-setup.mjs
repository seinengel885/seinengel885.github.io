import { execFileSync } from "node:child_process";

export default function baueVorschau() {
  execFileSync("node", ["tools/vorschau.mjs", "einkaufsplaner", "einkaufsplan", "test-results/vorschau-ep"], {
    stdio: "inherit",
  });
}
