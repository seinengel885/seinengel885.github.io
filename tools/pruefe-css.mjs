import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

/** Ersetzt jedes Zeichen außer Zeilenumbrüchen durch ein Leerzeichen, damit Positionen und Zeilen stimmen. */
const leeren = (/** @type {string} */ s) => s.replace(/[^\n]/g, " ");

const zeileVon = (/** @type {string} */ text, /** @type {number} */ index) => text.slice(0, index).split("\n").length;

/**
 * @param {string} pfad
 * @param {string} text
 * @param {string} [praefix] erlaubtes Klassenpräfix einer App (aus app.json)
 * @returns {string[]}
 */
export function pruefeCss(pfad, text, praefix) {
  if (pfad.endsWith("shared/css/tokens.css")) return [];
  const sauber = text.replace(/\/\*[\s\S]*?\*\//g, leeren).replace(/@media[^{]*(?=\{)/g, leeren);
  /** @type {string[]} */
  const meldungen = [];

  for (const k of sauber.matchAll(/\{([^{}]*)\}/g)) {
    const koerper = k[1];
    const start = (k.index ?? 0) + 1;
    for (const f of koerper.matchAll(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/gi)) {
      meldungen.push(`${pfad}:${zeileVon(sauber, start + (f.index ?? 0))} Farbe statt var(--…): ${f[0]}`);
    }
    for (const w of koerper.matchAll(/(?<![\w.-])(\d*\.?\d+)(px|rem|em)\b/g)) {
      if (Number(w[1]) === 0 || w[0] === "1px") continue;
      meldungen.push(`${pfad}:${zeileVon(sauber, start + (w.index ?? 0))} Wert statt var(--…): ${w[0]}`);
    }
  }

  const erwartet = pfad.includes("shared/css/bausteine/")
    ? "b-"
    : (praefix ?? (pfad.startsWith("_vorlage/") ? "vl-" : ""));
  if (erwartet) {
    for (const h of sauber.matchAll(/[^{};]+(?=\{)/g)) {
      if (h[0].trim().startsWith("@")) continue;
      for (const c of h[0].matchAll(/\.([a-z_][\w-]*)/gi)) {
        if (c[1].startsWith(erwartet)) continue;
        meldungen.push(
          `${pfad}:${zeileVon(sauber, (h.index ?? 0) + (c.index ?? 0))} Klasse .${c[1]} ohne Präfix ${erwartet}`,
        );
      }
    }
  }
  return meldungen;
}

/**
 * @param {string} pfad
 * @param {string} text
 * @returns {string[]}
 */
export function pruefeHtml(pfad, text) {
  /** @type {string[]} */
  const meldungen = [];
  const finde = (
    /** @type {RegExp} */ re,
    /** @type {string} */ was,
    /** @type {(m: RegExpMatchArray) => boolean} */ gilt = () => true,
  ) => {
    for (const m of text.matchAll(re)) {
      if (gilt(m)) meldungen.push(`${pfad}:${zeileVon(text, m.index ?? 0)} Inline-JS/CSS: ${was}`);
    }
  };
  finde(/<script\b([^>]*)>/gi, "<script> ohne src", (m) => !/\ssrc\s*=/i.test(m[1]));
  finde(/<style\b/gi, "<style>");
  finde(/<[a-z][^>]*\sstyle\s*=/gi, "style-Attribut");
  return meldungen;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dateien = execFileSync("git", ["ls-files"], { encoding: "utf8" })
    .split("\n")
    .filter((p) => p && !p.startsWith("shared/vendor/"));
  /** @type {Map<string, any>} Ordner mit app.json → deren Inhalt */
  const apps = new Map(
    dateien.filter((p) => p.endsWith("/app.json")).map((p) => [dirname(p), JSON.parse(readFileSync(p, "utf8"))]),
  );
  const appOrdner = (/** @type {string} */ p) => [...apps.keys()].find((o) => p.startsWith(`${o}/`));
  /** @type {string[]} */
  const meldungen = [];
  for (const p of dateien) {
    const ordner = appOrdner(p);
    if (p.endsWith(".css") && (p.startsWith("shared/css/") || ordner)) {
      meldungen.push(...pruefeCss(p, readFileSync(p, "utf8"), ordner ? apps.get(ordner).css : undefined));
    }
    if (p.endsWith(".html") && (p.startsWith("shared/") || ordner)) {
      meldungen.push(...pruefeHtml(p, readFileSync(p, "utf8")));
    }
  }
  if (meldungen.length) {
    console.log(meldungen.join("\n"));
    process.exitCode = 1;
  }
}
