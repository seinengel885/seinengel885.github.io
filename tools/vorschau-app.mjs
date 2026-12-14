/* Baut eine klickbare Vorschau einer App im Demo-Modus (ohne Anmeldung, Daten nur im Speicher).

     node tools/vorschau-app.mjs <ordner> <ziel>
     node tools/vorschau-app.mjs _vorlage /tmp/vorschau-vorlage

   Kopiert <ordner> (ohne Tests und e2e) nach <ziel> und shared/{css,js,vendor,config.js,version.js,footer.js} nach
   <ziel>/shared, schreibt ../shared/ zu shared/ um und lädt vor main.js shared/js/demo-an.js (setzt DEMO).
   Ein vorhandenes <ziel> wird nur ersetzt, wenn es leer ist oder die Marker-Datei .vorschau-app enthält (legt das
   Werkzeug selbst an); es darf weder Repo-Wurzel noch Quelle noch ein Oberordner davon sein (Symlinks aufgelöst).
   Unterordner der App werden rekursiv umgeschrieben.
   Gibt die Dateiliste für den Artefakt-Aufruf (files) als JSON aus. */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** Marker-Datei: Nur Ordner mit diesem Marker (oder leere/fehlende) werden überschrieben. */
export const MARKER = ".vorschau-app";
const DEMO_SKRIPT = '<script src="shared/js/demo-an.js"></script>\n';

/**
 * Schreibt eine Seite für die Vorschau um.
 * @param {string} html
 * @returns {string}
 */
export function schreibeUm(html) {
  const mitDemo = html.replace(/(<script[^>]*\ssrc="main\.js"[^>]*>)/, `${DEMO_SKRIPT}$1`);
  if (mitDemo === html) throw new Error("main.js nicht gefunden");
  return mitDemo.replaceAll("../shared/", "shared/");
}

/**
 * Löst Symlinks auf; für nicht vorhandene Pfade den nächsten vorhandenen Oberordner.
 * @param {string} pfad
 * @returns {string}
 */
function echterPfad(pfad) {
  const p = resolve(pfad);
  try {
    return realpathSync(p);
  } catch {
    const oben = dirname(p);
    return oben === p ? p : join(echterPfad(oben), basename(p));
  }
}

/**
 * Verhindert, dass das Ziel Repo, Quelle oder einen Oberordner überschreibt, und dass ein fremder,
 * nicht leerer Ordner (ohne Marker `.vorschau-app`) ersetzt wird. Symlinks werden aufgelöst.
 * @param {string} wurzel
 * @param {string} quelle
 * @param {string} ziel
 */
export function pruefeZiel(wurzel, quelle, ziel) {
  const z = echterPfad(ziel);
  const enthaelt = (/** @type {string} */ aussen, /** @type {string} */ innen) =>
    innen === aussen || innen.startsWith(aussen.endsWith(sep) ? aussen : aussen + sep);
  const w = echterPfad(wurzel);
  if (enthaelt(z, w) || enthaelt(z, echterPfad(quelle)) || enthaelt(w, z)) {
    throw new Error(`Ziel nicht erlaubt: ${ziel}`);
  }
  if (existsSync(z) && readdirSync(z).length > 0 && !existsSync(join(z, MARKER))) {
    throw new Error(`Ziel ist nicht leer und trägt keinen Marker ${MARKER} (kein Ordner dieses Werkzeugs): ${ziel}`);
  }
}

/**
 * Kürzt `../shared/` für eine Datei in `tiefe` Unterordnern (0 = Wurzel der App) auf den Pfad im Ziel.
 * @param {string} text
 * @param {number} tiefe
 * @returns {string}
 */
export function schreibeUmTiefe(text, tiefe) {
  return text.replaceAll(`${"../".repeat(tiefe + 1)}shared/`, `${"../".repeat(tiefe) || "./"}shared/`);
}

/** @param {string} ziel @param {string} ordner */
function liste(ziel, ordner = ziel) {
  /** @type {Record<string, string>} */
  const files = {};
  for (const n of readdirSync(ordner)) {
    const p = join(ordner, n);
    if (statSync(p).isDirectory()) Object.assign(files, liste(ziel, p));
    else if (n !== "index.html" || ordner !== ziel) files[relative(ziel, p).split(sep).join("/")] = p;
  }
  return files;
}

/**
 * Schreibt Importe und Stile in `ordner` (rekursiv, ohne `shared`) auf Pfade im Ziel um.
 * @param {string} wurzelOrdner
 * @param {string} ordner
 */
function schreibeOrdnerUm(wurzelOrdner, ordner = wurzelOrdner) {
  for (const n of readdirSync(ordner)) {
    const p = join(ordner, n);
    if (statSync(p).isDirectory()) {
      if (ordner !== wurzelOrdner || n !== "shared") schreibeOrdnerUm(wurzelOrdner, p);
    } else if (/\.(js|css)$/.test(n)) {
      const tiefe = relative(wurzelOrdner, ordner).split(sep).filter(Boolean).length;
      writeFileSync(p, schreibeUmTiefe(readFileSync(p, "utf8"), tiefe));
    }
  }
}

/**
 * Baut die Vorschau von `ordner` (relativ zur Repo-Wurzel) nach `ziel`.
 * @param {string} ordner
 * @param {string} ziel
 * @returns {{ page: string, files: Record<string, string> }}
 */
export function baue(ordner, ziel) {
  const wurzel = fileURLToPath(new URL("..", import.meta.url));
  const quelle = join(wurzel, ordner);
  pruefeZiel(wurzel, quelle, ziel);
  rmSync(ziel, { recursive: true, force: true });
  mkdirSync(join(ziel, "shared"), { recursive: true });
  writeFileSync(join(ziel, MARKER), "Von tools/vorschau-app.mjs erzeugt; darf überschrieben werden.\n");
  cpSync(quelle, ziel, { recursive: true, filter: (p) => basename(p) !== "e2e" && !/\.(test|spec)\.js$/.test(p) });
  for (const f of ["css", "js", "vendor", "config.js", "version.js", "footer.js"]) {
    cpSync(join(wurzel, "shared", f), join(ziel, "shared", f), {
      recursive: true,
      filter: (p) => !/\.(test|spec)\.js$/.test(p),
    });
  }
  const seite = join(ziel, "index.html");
  writeFileSync(seite, schreibeUm(readFileSync(seite, "utf8")));
  schreibeOrdnerUm(ziel);
  return { page: seite, files: liste(ziel) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [ordner, ziel] = process.argv.slice(2);
  if (!ordner || !ziel) throw new Error("Aufruf: node tools/vorschau-app.mjs <ordner> <ziel>");
  console.log(JSON.stringify(baue(ordner, resolve(ziel)), null, 1));
}
