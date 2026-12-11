import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { dateiliste } from "./pruefe-dateien.mjs";

/** Ersetzt jedes Zeichen außer Zeilenumbrüchen durch ein Leerzeichen, damit Positionen und Zeilen stimmen. */
const leeren = (/** @type {string} */ s) => s.replace(/[^\n]/g, " ");

const zeileVon = (/** @type {string} */ text, /** @type {number} */ index) => text.slice(0, index).split("\n").length;

const FARBNAMEN = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
  cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
  darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
  firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
  hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
  lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
  mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred
  midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
  rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen`.split(/\s+/),
);
const FARB_EIGENSCHAFT = /color|background|border|outline|fill|stroke|shadow|caret|accent|decoration|rule|mask|^--/;
const FARBFUNKTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix|color)\(/gi;

/**
 * Prüft eine Deklaration `eigenschaft:wert`; `start` ist ihre Position in `sauber`.
 * @param {string} pfad
 * @param {string} sauber
 * @param {string} dekl
 * @param {number} start
 * @returns {string[]}
 */
function pruefeDeklaration(pfad, sauber, dekl, start) {
  const doppel = dekl.indexOf(":");
  if (doppel < 0) return [];
  const eigenschaft = dekl.slice(0, doppel).trim().toLowerCase();
  const wert = dekl.slice(doppel + 1).replace(/"[^"]*"|'[^']*'|url\([^)]*\)/gi, leeren);
  const versatz = start + doppel + 1;
  /** @type {string[]} */
  const meldungen = [];
  const melde = (/** @type {string} */ was, /** @type {RegExpMatchArray} */ f) =>
    meldungen.push(`${pfad}:${zeileVon(sauber, versatz + (f.index ?? 0))} ${was} statt var(--…): ${f[0]}`);
  for (const f of wert.matchAll(/#[0-9a-f]{3,8}\b/gi)) melde("Farbe", f);
  for (const f of wert.matchAll(FARBFUNKTION)) melde("Farbe", f);
  if (FARB_EIGENSCHAFT.test(eigenschaft)) {
    for (const f of wert.matchAll(/(?<![\w-])[a-z]+(?![\w(-])/gi)) {
      if (FARBNAMEN.has(f[0].toLowerCase())) melde("Farbe", f);
    }
  }
  for (const w of wert.matchAll(/(?<![\w.])-?(\d*\.?\d+)(px|rem|em)\b/g)) {
    if (Number(w[1]) !== 0 && w[0] !== "1px") melde("Wert", w);
  }
  return meldungen;
}

/**
 * @param {string} pfad
 * @param {string} text
 * @param {string} [praefix] erlaubtes Klassenpräfix einer App (aus app.json)
 * @returns {string[]}
 */
export function pruefeCss(pfad, text, praefix) {
  if (pfad.endsWith("shared/css/tokens.css")) return [];
  const sauber = text.replace(/\/\*[\s\S]*?\*\//g, leeren);
  /** @type {string[]} */
  const meldungen = [];
  for (const s of sauber.matchAll(/([^{};]*)([{};])/g)) {
    if (s[2] !== "{") meldungen.push(...pruefeDeklaration(pfad, sauber, s[1], s.index ?? 0));
  }

  const erwartet = pfad.includes("shared/css/bausteine/") ? "b-" : (praefix ?? "");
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
  finde(/<[a-z][^>]*\son[a-z]+\s*=/gi, "on…-Attribut");
  finde(/\s(?:href|src|action|formaction|xlink:href)\s*=\s*["']?\s*javascript:/gi, "javascript:-URL");
  return meldungen;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dateien = dateiliste().filter((p) => !p.startsWith("shared/vendor/"));
  /** @type {Map<string, any>} Ordner mit app.json → deren Inhalt */
  const apps = new Map(
    dateien.filter((p) => p.endsWith("/app.json")).map((p) => [dirname(p), JSON.parse(readFileSync(p, "utf8"))]),
  );
  const appOrdner = (/** @type {string} */ p) => [...apps.keys()].find((o) => p.startsWith(`${o}/`));
  /** @type {string[]} Altbestand in App-Ordnern; die Liste darf nur schrumpfen. */
  const ausnahmen = JSON.parse(readFileSync(new URL("css-ausnahmen.json", import.meta.url), "utf8"));
  /** @type {string[]} */
  const meldungen = [];
  for (const p of dateien.filter((d) => !ausnahmen.includes(d))) {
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
