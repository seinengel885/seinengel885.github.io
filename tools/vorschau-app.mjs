/* Baut eine klickbare Vorschau einer App im Demo-Modus (ohne Anmeldung, Daten nur im Speicher).

     node tools/vorschau-app.mjs <ordner> <ziel>
     node tools/vorschau-app.mjs _vorlage /tmp/vorschau-vorlage

   Kopiert <ordner> (ohne Tests und e2e) nach <ziel> und shared/{css,js,vendor,config.js,version.js,footer.js} nach
   <ziel>/shared, schreibt ../shared/ zu shared/ um und lädt vor main.js shared/js/demo-an.js (setzt DEMO).
   Ein vorhandenes <ziel> wird ersetzt; es darf weder Repo-Wurzel noch Quelle noch ein Oberordner davon sein.
   Gibt die Dateiliste für den Artefakt-Aufruf (files) als JSON aus. */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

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
 * Verhindert, dass das Ziel Repo, Quelle oder einen Oberordner überschreibt.
 * @param {string} wurzel
 * @param {string} quelle
 * @param {string} ziel
 */
export function pruefeZiel(wurzel, quelle, ziel) {
  const z = resolve(ziel);
  const enthaelt = (/** @type {string} */ aussen, /** @type {string} */ innen) =>
    innen === aussen || innen.startsWith(aussen.endsWith(sep) ? aussen : aussen + sep);
  if (enthaelt(z, resolve(wurzel)) || enthaelt(z, resolve(quelle)) || enthaelt(resolve(wurzel), z)) {
    throw new Error(`Ziel nicht erlaubt: ${ziel}`);
  }
}

/** @param {string} ziel @param {string} ordner */
function liste(ziel, ordner = ziel) {
  /** @type {Record<string, string>} */
  const files = {};
  for (const n of readdirSync(ordner)) {
    const p = join(ordner, n);
    if (statSync(p).isDirectory()) Object.assign(files, liste(ziel, p));
    else if (n !== "index.html" || ordner !== ziel) files[relative(ziel, p)] = p;
  }
  return files;
}

/** @param {string} ordner @param {string} ziel */
function baue(ordner, ziel) {
  const wurzel = fileURLToPath(new URL("..", import.meta.url));
  const quelle = join(wurzel, ordner);
  pruefeZiel(wurzel, quelle, ziel);
  rmSync(ziel, { recursive: true, force: true });
  mkdirSync(join(ziel, "shared"), { recursive: true });
  cpSync(quelle, ziel, { recursive: true, filter: (p) => !/\.test\.js$|\/e2e(\/|$)|\.spec\.js$/.test(p) });
  for (const f of ["css", "js", "vendor", "config.js", "version.js", "footer.js"]) {
    cpSync(join(wurzel, "shared", f), join(ziel, "shared", f), {
      recursive: true,
      filter: (p) => !/\.(test|spec)\.js$/.test(p),
    });
  }
  const seite = join(ziel, "index.html");
  writeFileSync(seite, schreibeUm(readFileSync(seite, "utf8")));
  // Importe und Stile der App zeigen ebenfalls auf ../shared/
  for (const n of readdirSync(ziel).filter((n) => /\.(js|css)$/.test(n))) {
    const datei = join(ziel, n);
    writeFileSync(datei, readFileSync(datei, "utf8").replaceAll("../shared/", "shared/"));
  }
  console.log(JSON.stringify({ page: seite, files: liste(ziel) }, null, 1));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [ordner, ziel] = process.argv.slice(2);
  if (!ordner || !ziel) throw new Error("Aufruf: node tools/vorschau-app.mjs <ordner> <ziel>");
  baue(ordner, resolve(ziel));
}
