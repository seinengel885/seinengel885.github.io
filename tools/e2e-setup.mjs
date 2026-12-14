import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { baue } from "./vorschau-app.mjs";

const ZIEL = resolve("test-results/vorschau-ep");

/**
 * Baut die Demo-Vorschau des Einkaufsplaners für die E2E-Tests. Das Werkzeug baut nicht ins Repo,
 * daher erst in einen Temp-Ordner bauen, dann unter test-results/ kopieren (dort liefert der Testserver aus).
 */
export default function baueVorschau() {
  const tmp = join(mkdtempSync(join(tmpdir(), "vorschau-ep-")), "app");
  baue("einkaufsplaner", tmp);
  rmSync(ZIEL, { recursive: true, force: true });
  cpSync(tmp, ZIEL, { recursive: true });
}
