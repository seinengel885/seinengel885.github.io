import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { planeNeueApp, schreibeNeueApp } from "./neue-app.mjs";

const OPT = { ordner: "probe-app", name: "Probe-App", praefix: "probe_", css: "pb-" };

/** @param {Partial<typeof OPT>} [o] */
const plan = (o) => planeNeueApp({ ...OPT, ...o }).dateien;
/** @param {string} pfad @param {Partial<typeof OPT>} [o] */
const text = (pfad, o) => {
  const d = plan(o).find((x) => x.pfad === pfad);
  if (!d) throw new Error(`fehlt: ${pfad}`);
  return String(d.inhalt);
};

describe("planeNeueApp", () => {
  it("ersetzt das CSS-Präfix in Klassen, Ids und Skripten, nicht in fremden Wörtern", () => {
    expect(text("app.css")).toContain(".pb-kopf");
    expect(text("index.html")).toContain('id="pb-neu"');
    expect(text("main.js")).toContain('getElementById("pb-liste")');
    expect(text("liste.js")).toContain("pb-erledigt");
    for (const d of plan()) if (/\.(css|js|html)$/.test(d.pfad)) expect(String(d.inhalt)).not.toMatch(/(?<![\w])-{0,2}vl-/);
  });
  it("lässt fremde Wörter unverändert und ersetzt --vl- (synthetische Wurzel)", () => {
    const wurzel = mkdtempSync(join(tmpdir(), "neue-app-"));
    mkdirSync(join(wurzel, "_vorlage"));
    writeFileSync(join(wurzel, "_vorlage/app.css"), ".evl-x { a: b }\n.xvorlage_y {}\n.k { c: var(--vl-a); }\n");
    const t = String(planeNeueApp({ ...OPT, wurzel }).dateien[0].inhalt);
    expect(t).toContain("evl-x");
    expect(t).toContain("xvorlage_y");
    expect(t).toContain("var(--pb-a)");
  });
  it("wertet $-Muster im Namen nicht aus", () => {
    expect(text("index.html", { name: "A$1B$'C" })).toContain("<title>A$1B$'C</title>");
    expect(JSON.parse(text("manifest.webmanifest", { name: "A$1B$'C" })).name).toBe("A$1B$'C");
  });
  it("behält die Formatierung des Manifests", () => {
    const orig = readFileSync(join(import.meta.dirname, "..", "_vorlage/manifest.webmanifest"), "utf8");
    expect(text("manifest.webmanifest")).toBe(orig.replace(/"(name|short_name)": "[^"]*"/g, '"$1": "Probe-App"'));
  });
  it("ersetzt das Tabellenpräfix", () => {
    expect(text("main.js")).toContain("probe_eintraege");
    expect(text("demo-daten.js")).toMatch(/Tables<.probe_eintraege.>/);
    expect(text("eintrag-logik.js")).toMatch(/Tables<.probe_eintraege.>/);
    for (const d of plan()) if (/\.js$/.test(d.pfad)) expect(String(d.inhalt)).not.toContain("vorlage_");
  });
  it("schreibt app.json", () => {
    expect(JSON.parse(text("app.json"))).toEqual({ name: "Probe-App", praefix: "probe_", css: "pb-" });
    expect(text("app.json")).toBe(`{ "name": "Probe-App", "praefix": "probe_", "css": "pb-" }\n`);
  });
  it("setzt die App-Kennung und die Ziel-Adresse der Mitteilung", () => {
    expect(text("erinnerungen.js")).toContain('app: "probe-app"');
    expect(text("erinnerungen.js")).toContain('ziel_url: "/probe-app/"');
  });
  it("passt Namen in Seite, Manifest und Kommentaren an, start_url und scope bleiben relativ", () => {
    expect(text("index.html")).toContain("<title>Probe-App</title>");
    expect(text("index.html")).toContain('content="Probe-App"');
    expect(text("index.html")).toContain('<h1 class="b-kopf__titel">Probe-App</h1>');
    const m = JSON.parse(text("manifest.webmanifest"));
    expect(m).toMatchObject({ name: "Probe-App", short_name: "Probe-App", start_url: "./", scope: "./" });
    expect(text("sw.js")).toContain("Service Worker von Probe-App");
    expect(text("sw-logik.test.js")).toContain("probe.example/probe-app/");
  });
  it("benennt e2e-Datei um und passt Pfade an", () => {
    expect(plan().map((d) => d.pfad)).toContain("e2e/probe-app.spec.js");
    expect(plan().map((d) => d.pfad)).not.toContain("e2e/vorlage.spec.js");
    const e = text("e2e/probe-app.spec.js");
    expect(e).toContain('"/probe-app/?demo"');
    expect(e).toContain('a[href="probe-app/"]');
    expect(e).toContain("verlinkt Probe-App");
    expect(e).toContain("#pb-liste");
  });
  it("kopiert Icons unverändert als Buffer", () => {
    const icon = plan().find((d) => d.pfad === "icons/icon-192.png");
    expect(Buffer.isBuffer(icon?.inhalt)).toBe(true);
    expect(icon?.inhalt).toEqual(readFileSync(join(import.meta.dirname, "..", "_vorlage/icons/icon-192.png")));
  });
  it("lehnt ungültige Angaben ab", () => {
    expect(() => planeNeueApp({ ...OPT, praefix: "Todo" })).toThrow(/Präfix/);
    expect(() => planeNeueApp({ ...OPT, praefix: "probe" })).toThrow(/Präfix/);
    expect(() => planeNeueApp({ ...OPT, css: "PB-" })).toThrow(/CSS/);
    expect(() => planeNeueApp({ ...OPT, css: "pb" })).toThrow(/CSS/);
    expect(() => planeNeueApp({ ...OPT, ordner: "../x" })).toThrow(/Ordner/);
    expect(() => planeNeueApp({ ...OPT, ordner: "Probe" })).toThrow(/Ordner/);
    expect(() => planeNeueApp({ ...OPT, name: " " })).toThrow(/Name/);
    expect(() => planeNeueApp({ ...OPT, name: 'A"B' })).toThrow(/Name/);
  });
  it("lehnt reservierte Tabellenpräfixe ab", () => {
    for (const praefix of ["kern_", "docs_", "allowed_", "private_"]) {
      expect(() => planeNeueApp({ ...OPT, praefix })).toThrow(/Präfix/);
    }
    expect(() => planeNeueApp({ ...OPT, praefix: "docs_" })).toThrow(/reserviert|nicht erlaubt/);
  });
  it("lehnt Präfixe vorhandener Apps ab", () => {
    const wurzel = mkdtempSync(join(tmpdir(), "neue-app-"));
    cpSync(join(import.meta.dirname, "..", "_vorlage"), join(wurzel, "_vorlage"), { recursive: true });
    mkdirSync(join(wurzel, "andere"));
    writeFileSync(join(wurzel, "andere/app.json"), JSON.stringify({ name: "A", praefix: "belegt_", css: "bl-" }));
    expect(() => planeNeueApp({ ...OPT, wurzel, praefix: "belegt_" })).toThrow(/vergeben/);
    expect(() => planeNeueApp({ ...OPT, wurzel, css: "bl-" })).toThrow(/vergeben/);
    expect(planeNeueApp({ ...OPT, wurzel }).dateien.length).toBeGreaterThan(10);
  });
  it("lehnt einen vorhandenen Ordner ab", () => {
    expect(() => planeNeueApp({ ...OPT, ordner: "shared" })).toThrow(/vorhanden/);
  });
});

describe("planeNeueApp ohne Erinnerungen", () => {
  const ohne = () => plan({ erinnerungen: false });
  it("lässt Push-Dateien weg", () => {
    const pfade = ohne().map((d) => d.pfad);
    for (const f of ["erinnerungen.js", "sw-logik.js", "sw-logik.test.js", "e2e/erinnerungen.spec.js"]) {
      expect(pfade).not.toContain(f);
    }
    expect(pfade).toContain("main.js");
  });
  it("behält den Service Worker für den Start ohne Netz, ohne Push-Teil", () => {
    const sw = String(ohne().find((d) => d.pfad === "sw.js")?.inhalt);
    expect(sw).toContain("sw-cache.js");
    expect(sw).not.toMatch(/sw-logik|showNotification/);
    expect(String(ohne().find((d) => d.pfad === "main.js")?.inhalt)).toContain('meldeServiceWorkerAn("sw.js")');
  });
  it("entfernt Import, Aufruf und Marker-Blöcke", () => {
    const main = String(ohne().find((d) => d.pfad === "main.js")?.inhalt);
    expect(main).not.toMatch(/erinnerungen/i);
    expect(main).not.toContain("\n\n\n");
    for (const d of ohne()) expect(String(d.inhalt)).not.toMatch(/erinnerungen:(anfang|ende)/);
    const html = String(ohne().find((d) => d.pfad === "index.html")?.inhalt);
    expect(html).not.toContain("-push");
    expect(html).toContain('id="pb-liste"');
  });
  it("enthält kein push, sw-logik oder mitteilen mehr", () => {
    for (const d of ohne()) if (typeof d.inhalt === "string") expect(d.inhalt).not.toMatch(/push|sw-logik|mitteilen/i);
  });
  it("behält Marker und Push-Teile mit Erinnerungen (Standard)", () => {
    const pfade = plan().map((d) => d.pfad);
    expect(pfade).toContain("erinnerungen.js");
    expect(pfade).toContain("sw.js");
    expect(text("index.html")).toContain("<!-- erinnerungen:anfang -->");
    expect(text("main.js")).toContain("richteErinnerungenEin(quelle)");
  });
  it("meldet übrig gebliebene Push-Bezüge als Fehler (synthetische Wurzel)", () => {
    const wurzel = mkdtempSync(join(tmpdir(), "neue-app-"));
    mkdirSync(join(wurzel, "_vorlage"));
    writeFileSync(join(wurzel, "_vorlage/main.js"), "pushAktivieren();\n");
    expect(() => planeNeueApp({ ...OPT, wurzel, erinnerungen: false })).toThrow(/Erinnerungen/);
  });
});

describe("schreibeNeueApp", () => {
  it("schreibt alle Dateien einschließlich Unterordnern", () => {
    const wurzel = mkdtempSync(join(tmpdir(), "neue-app-"));
    cpSync(join(import.meta.dirname, "..", "_vorlage"), join(wurzel, "_vorlage"), { recursive: true });
    mkdirSync(join(wurzel, "shared"));
    const n = schreibeNeueApp({ ...OPT, wurzel });
    expect(n).toBeGreaterThan(10);
    expect(existsSync(join(wurzel, "probe-app/e2e/probe-app.spec.js"))).toBe(true);
    expect(readFileSync(join(wurzel, "probe-app/app.json"), "utf8")).toContain("probe_");
    expect(() => schreibeNeueApp({ ...OPT, wurzel })).toThrow(/vorhanden/);
  });
});
