import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dateiliste } from "./pruefe-dateien.mjs";

const JWT = /eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]*/g;

/** @param {string} text */
function enthaeltAdminJwt(text) {
  for (const treffer of text.matchAll(JWT)) {
    try {
      if (Buffer.from(treffer[1], "base64url").toString("utf8").includes("service_role")) return true;
    } catch {
      /* kein lesbarer JWT */
    }
  }
  return false;
}

/** @param {string} wort */
function maskiere(wort) {
  return wort.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Prüft einen Text auf persönliche Begriffe (nur ganze Wörter) und geheime Schlüssel.
 * @param {string} quelle z. B. "pfad:zeile" oder "commit abc1234"
 * @param {string} text
 * @param {string[]} begriffe kleingeschrieben
 * @returns {string[]}
 */
export function pruefeText(quelle, text, begriffe) {
  const meldungen = [];
  for (const begriff of begriffe) {
    const muster = new RegExp(`(?<![\\p{L}\\p{N}])${maskiere(begriff)}(?![\\p{L}\\p{N}])`, "iu");
    if (muster.test(text)) meldungen.push(`${quelle} persönlicher Begriff „${begriff}“`);
  }
  if (/sb_secret_[\w-]{10,}/.test(text)) meldungen.push(`${quelle} geheimer Schlüssel (sb_secret)`);
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text))
    meldungen.push(`${quelle} geheimer Schlüssel (privater Schlüssel)`);
  if (/\bsbp_[0-9a-f]{20,}/.test(text)) meldungen.push(`${quelle} geheimer Schlüssel (Supabase-Zugangstoken)`);
  if (/VAPID_PRIVATE_KEY["']?\s*[=:]\s*["']?[\w-]{40,}/i.test(text))
    meldungen.push(`${quelle} geheimer Schlüssel (privater VAPID-Schlüssel)`);
  if (enthaeltAdminJwt(text)) meldungen.push(`${quelle} geheimer Schlüssel (JWT mit service_role)`);
  return meldungen;
}

/**
 * Liest die Wortliste (Pfad aus PRIVAT_WORTLISTE, sonst .privat-wortliste.txt).
 * @param {Record<string, string | undefined>} env
 * @returns {{ begriffe: string[], fehlt: boolean }}
 */
export function ladeBegriffe(env) {
  const pfad = env.PRIVAT_WORTLISTE || ".privat-wortliste.txt";
  if (!existsSync(pfad)) return { begriffe: [], fehlt: true };
  const begriffe = readFileSync(pfad, "utf8")
    .split("\n")
    .map((zeile) => zeile.trim().toLowerCase())
    .filter((zeile) => zeile && !zeile.startsWith("#"));
  return { begriffe, fehlt: begriffe.length === 0 };
}

/** @param {string[]} begriffe */
function pruefeDateien(begriffe) {
  const pfade = dateiliste().filter((p) => !p.startsWith("shared/vendor/") && p !== "package-lock.json");
  const meldungen = [];
  for (const pfad of pfade) {
    meldungen.push(...pruefeText(`${pfad} (Dateipfad)`, pfad, begriffe));
    const daten = readFileSync(pfad);
    if (daten.includes(0)) continue;
    const zeilen = daten.toString("utf8").split("\n");
    for (let i = 0; i < zeilen.length; i++) meldungen.push(...pruefeText(`${pfad}:${i + 1}`, zeilen[i], begriffe));
  }
  return meldungen;
}

/** @param {string[]} begriffe */
function pruefeCommits(begriffe) {
  const basis = process.env.PRIVAT_BASIS || "origin/main";
  let ausgabe;
  try {
    ausgabe = execFileSync("git", ["log", "--format=%H%n%B%x00", `${basis}..HEAD`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    console.error(`Hinweis: Basis ${basis} nicht gefunden, Commit-Nachrichten nicht geprüft.`);
    return [];
  }
  return ausgabe
    .split("\0")
    .map((block) => block.replace(/^\n/, ""))
    .filter(Boolean)
    .flatMap((block) => {
      const [sha, ...rest] = block.split("\n");
      return pruefeText(`commit ${sha.slice(0, 7)}`, rest.join("\n"), begriffe);
    });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { begriffe, fehlt } = ladeBegriffe(process.env);
  if (fehlt && process.env.CI === "true") {
    console.log("Secret PRIVAT_WORTLISTE fehlt");
    process.exit(1);
  }
  if (fehlt) console.error("Hinweis: keine Wortliste (.privat-wortliste.txt), nur Schlüssel werden geprüft.");
  const meldungen = [...pruefeDateien(begriffe), ...pruefeCommits(begriffe)];
  if (meldungen.length) {
    console.log(meldungen.join("\n"));
    process.exitCode = 1;
  }
}
