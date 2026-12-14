import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dateiliste } from "./pruefe-dateien.mjs";

/**
 * Meldet Dateien über der Zeilengrenze. Altbestand darf bis zu seiner eingetragenen Zeilenzahl.
 * @param {{ pfad: string, zeilen: number }[]} dateien
 * @param {Record<string, number>} ausnahmen
 * @param {number} [grenze]
 * @returns {string[]}
 */
export function pruefeZeilen(dateien, ausnahmen, grenze = 300) {
  const meldungen = [];
  for (const { pfad, zeilen } of dateien) {
    const erlaubt = ausnahmen[pfad];
    if (erlaubt === undefined) {
      if (zeilen > grenze) meldungen.push(`${pfad}:${zeilen} mehr als ${grenze} Zeilen`);
    } else if (zeilen > erlaubt) {
      meldungen.push(`${pfad}:${zeilen} gewachsen über die Ausnahme von ${erlaubt} Zeilen`);
    }
  }
  return meldungen;
}

const BEREICHE = [
  "shared/js/",
  "shared/css/",
  "_vorlage/",
  "eisenbahn/",
  "tools/pruefe-",
  ".claude/hooks/",
  "supabase/functions/",
];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ausnahmen = JSON.parse(readFileSync(new URL("zeilen-ausnahmen.json", import.meta.url), "utf8"));
  const dateien = dateiliste()
    .filter((p) => /\.(js|mjs|css)$/.test(p) && !p.startsWith("shared/vendor/"))
    .filter((p) => p in ausnahmen || BEREICHE.some((b) => p.startsWith(b)))
    .map((pfad) => {
      const text = readFileSync(pfad, "utf8");
      return { pfad, zeilen: text.split("\n").length - (text.endsWith("\n") ? 1 : 0) };
    });
  const meldungen = pruefeZeilen(dateien, ausnahmen);
  if (meldungen.length) {
    console.log(meldungen.join("\n"));
    process.exitCode = 1;
  }
}
