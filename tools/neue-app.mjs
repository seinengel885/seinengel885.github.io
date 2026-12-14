/* Legt eine neue App als Kopie von _vorlage/ an.

     node tools/neue-app.mjs <ordner> "<Name>" <praefix_> <css->
     node tools/neue-app.mjs probe-app "Probe-App" probe_ pb-
     node tools/neue-app.mjs probe-app "Probe-App" probe_ pb- --ohne-erinnerungen

   Ersetzt nur echte Vorkommen: CSS-Präfix `vl-`, Tabellenpräfix `vorlage_`, App-Kennung `"vorlage"`, Ziel-Adresse
   `/_vorlage/`, Anzeigename (Titel, Manifest, Kommentare). Binärdateien (Icons) bleiben unverändert.
   Mit `--ohne-erinnerungen` fallen alle Push-Teile weg (Modul, Push-Teil des Service Workers, Knöpfe, Tests);
   der Service Worker für den Start ohne Netz bleibt.
   Die Migration der Vorlage wird nicht kopiert (Skill `schema-aenderung`). */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const TEXT = /\.(css|js|html|json|webmanifest|svg)$/;

const RESERVIERT = ["kern_", "docs_", "allowed_", "private_"];

/**
 * Prüft die Angaben für eine neue App.
 * @param {{ordner: string, name: string, praefix: string, css: string}} o
 * @param {string} wurzel Repo-Wurzel (für vorhandene Apps)
 */
function pruefe({ ordner, name, praefix, css }, wurzel) {
  if (!/^[a-z][a-z0-9-]*$/.test(ordner)) throw new Error(`Ordner ungültig (a-z, 0-9, -): ${ordner}`);
  if (!/^[a-z][a-z0-9]*_$/.test(praefix))
    throw new Error(`Präfix ungültig (klein, auf _ endend, z. B. todo_): ${praefix}`);
  if (!/^[a-z][a-z0-9]*-$/.test(css)) throw new Error(`CSS-Präfix ungültig (klein, auf - endend, z. B. td-): ${css}`);
  if (!name.trim() || /["<>&\\]/.test(name)) throw new Error(`Name ungültig: ${name}`);
  if (css === "vl-" || praefix === "vorlage_") throw new Error("Präfix der Vorlage nicht erlaubt");
  if (RESERVIERT.includes(praefix)) throw new Error(`Präfix reserviert (Datenbank-Kern): ${praefix}`);
  for (const a of vorhandeneApps(wurzel).filter((x) => x.ordner !== ordner)) {
    if (a.praefix === praefix) throw new Error(`Präfix schon vergeben (${a.ordner}): ${praefix}`);
    if (a.css === css) throw new Error(`CSS-Präfix schon vergeben (${a.ordner}): ${css}`);
  }
}

/**
 * Liest die `app.json` aller Ordner direkt unter `wurzel`.
 * @param {string} wurzel
 * @returns {{ordner: string, praefix?: string, css?: string}[]}
 */
function vorhandeneApps(wurzel) {
  return readdirSync(wurzel, { withFileTypes: true }).flatMap((e) => {
    const datei = join(wurzel, e.name, "app.json");
    if (!e.isDirectory() || !existsSync(datei)) return [];
    return [{ ordner: e.name, ...JSON.parse(readFileSync(datei, "utf8")) }];
  });
}

/**
 * Liest `ordner` rekursiv; Text als string, alles andere als Buffer.
 * @param {string} wurzel
 * @param {string} ordner
 * @returns {{pfad: string, inhalt: string|Buffer}[]}
 */
function lies(wurzel, ordner = wurzel) {
  return readdirSync(ordner).flatMap((n) => {
    const p = join(ordner, n);
    if (statSync(p).isDirectory()) return lies(wurzel, p);
    const pfad = relative(wurzel, p).split(sep).join("/"); // mit „/“ verglichen (PUSH_DATEIEN, e2e/…)
    return [{ pfad, inhalt: TEXT.test(n) ? readFileSync(p, "utf8") : readFileSync(p) }];
  });
}

/**
 * Ersetzungen je Art, jeweils explizit.
 * @param {string} text
 * @param {{ordner: string, name: string, praefix: string, css: string}} o
 * @returns {string}
 */
function ersetze(text, { ordner, name, praefix, css }) {
  // Funktions-Replacer: `$&`, `$1` usw. in Werten werden nicht ausgewertet.
  return text
    .replace(/(?<![\w-])(--)?vl-/g, (_, strich = "") => strich + css) // CSS-Klasse, Variable (--vl-), Element-Id
    .replace(/(?<!\w)vorlage_/g, () => praefix) // Tabellen-/Funktionsname
    .replace(/\bapp: "vorlage"/g, () => `app: "${ordner}"`) // App-Kennung in mitteilen
    .replace(/\/_vorlage\//g, () => `/${ordner}/`) // Ziel-Adresse, Test-Seite
    .replace(/"_vorlage\//g, () => `"${ordner}/`) // Link auf der Startseite
    .replace(/\/vorlage\//g, () => `/${ordner}/`) // Scope im Service-Worker-Test
    .replace(/<title>Vorlage</, () => `<title>${name}<`)
    .replace(/content="Vorlage"/g, () => `content="${name}"`)
    .replace(/titel">Vorlage</, () => `titel">${name}<`)
    .replace(/Service Worker der Vorlage/, () => `Service Worker von ${name}`)
    .replace(/Reine Logik der Vorlage-App/, () => `Reine Logik der App ${name}`)
    .replace(/^\/\* Vorlage:/, () => `/* ${name}:`)
    .replace(/verlinkt die Vorlage/, () => `verlinkt ${name}`);
}

const PUSH_DATEIEN = /^(erinnerungen\.js|sw-logik(\.test)?\.js|e2e\/erinnerungen\.spec\.js)$/;
const MARKER_BLOCK =
  /^[ \t]*(?:<!-- |\/\* )erinnerungen:anfang(?: -->| \*\/)\n[\s\S]*?^[ \t]*(?:<!-- |\/\* )erinnerungen:ende(?: -->| \*\/)\n/gm;
const ERINNERUNGS_ZEILE = /^.*erinnerungen\.js".*\n|^.*richteErinnerungenEin\(.*\n\n?/gm;

/**
 * Entfernt alle Push-Teile aus den geplanten Dateien und prüft, dass nichts übrig bleibt.
 * @param {{pfad: string, inhalt: string|Buffer}[]} dateien
 * @returns {{pfad: string, inhalt: string|Buffer}[]}
 */
function ohneErinnerungen(dateien) {
  const rest = dateien
    .filter((d) => !PUSH_DATEIEN.test(d.pfad))
    .map((d) =>
      typeof d.inhalt === "string"
        ? { pfad: d.pfad, inhalt: d.inhalt.replace(MARKER_BLOCK, "").replace(ERINNERUNGS_ZEILE, "") }
        : d,
    );
  for (const d of rest) {
    if (typeof d.inhalt === "string" && /push|sw-logik|mitteilen|erinnerungen:/i.test(d.inhalt)) {
      throw new Error(`Erinnerungen: Push-Bezug in ${d.pfad} übrig geblieben, Marker in der Vorlage ergänzen`);
    }
  }
  return rest;
}

/**
 * Plant die Dateien einer neuen App aus `_vorlage/` (rein, schreibt nichts).
 * @param {{ordner: string, name: string, praefix: string, css: string, wurzel?: string, erinnerungen?: boolean}} opt `wurzel`: Repo-Wurzel (Standard: dieses Repo); `erinnerungen`: Push-Teile behalten (Standard: ja)
 * @returns {{dateien: {pfad: string, inhalt: string|Buffer}[]}}
 */
export function planeNeueApp(opt) {
  const wurzel = opt.wurzel ?? REPO;
  pruefe(opt, wurzel);
  if (existsSync(join(wurzel, opt.ordner))) throw new Error(`Ordner ist schon vorhanden: ${opt.ordner}`);
  /** @type {{pfad: string, inhalt: string|Buffer}[]} */
  let dateien = lies(join(wurzel, "_vorlage")).map(({ pfad, inhalt }) => {
    const ziel = pfad === "e2e/vorlage.spec.js" ? `e2e/${opt.ordner}.spec.js` : pfad;
    if (typeof inhalt !== "string") return { pfad: ziel, inhalt };
    if (pfad === "app.json") {
      // Textersetzung statt JSON.stringify: Format der Vorlage (Biome) bleibt erhalten.
      /** @type {Record<string, string>} */
      const werte = { name: opt.name, praefix: opt.praefix, css: opt.css };
      return {
        pfad: ziel,
        inhalt: inhalt.replace(/"(name|praefix|css)": "[^"]*"/g, (_, k) => `"${k}": ${JSON.stringify(werte[k])}`),
      };
    }
    if (pfad === "manifest.webmanifest") {
      return { pfad: ziel, inhalt: inhalt.replace(/"(name|short_name)": "[^"]*"/g, (_, k) => `"${k}": "${opt.name}"`) };
    }
    return { pfad: ziel, inhalt: ersetze(inhalt, opt) };
  });
  if (opt.erinnerungen === false) dateien = ohneErinnerungen(dateien);
  for (const d of dateien) {
    if (typeof d.inhalt === "string" && /(?<![A-Za-z0-9])vorlage|(?<!\w)-{0,2}vl-/i.test(d.inhalt)) {
      throw new Error(
        `Unersetztes Vorkommen von „Vorlage“ bzw. „vl-“ in ${d.pfad}: Ersetzungsliste in tools/neue-app.mjs ergänzen`,
      );
    }
  }
  return { dateien };
}

/**
 * Schreibt die geplante App nach `<wurzel>/<ordner>`.
 * @param {{ordner: string, name: string, praefix: string, css: string, wurzel?: string, erinnerungen?: boolean}} opt
 * @returns {number} Zahl der Dateien
 */
export function schreibeNeueApp(opt) {
  const wurzel = opt.wurzel ?? REPO;
  const { dateien } = planeNeueApp(opt);
  for (const d of dateien) {
    const p = join(wurzel, opt.ordner, d.pfad);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, d.inhalt);
  }
  return dateien.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const erinnerungen = !args.includes("--ohne-erinnerungen");
  const [ordner, name, praefix, css] = args.filter((a) => !a.startsWith("--"));
  if (!ordner || !name || !praefix || !css) {
    throw new Error('Aufruf: node tools/neue-app.mjs <ordner> "<Name>" <praefix_> <css-> [--ohne-erinnerungen]');
  }
  console.log(`${schreibeNeueApp({ ordner, name, praefix, css, erinnerungen })} Dateien nach ${ordner}/ geschrieben`);
}
