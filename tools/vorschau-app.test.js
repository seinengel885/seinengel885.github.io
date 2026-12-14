import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { baue, MARKER, pruefeZiel, schreibeUm, schreibeUmTiefe } from "./vorschau-app.mjs";

describe("schreibeUm", () => {
  const html = [
    '<link rel="stylesheet" href="../shared/css/alle.css">',
    '<script src="../shared/config.js"></script>',
    '<script type="module" src="main.js"></script>',
  ].join("\n");
  it("ersetzt ../shared/ durch shared/", () => {
    expect(schreibeUm(html)).not.toContain("../shared/");
    expect(schreibeUm(html)).toContain('href="shared/css/alle.css"');
  });
  it("fügt demo-an.js genau einmal vor main.js ein", () => {
    const aus = schreibeUm(html);
    expect(aus.match(/demo-an\.js/g)).toHaveLength(1);
    expect(aus.indexOf("demo-an.js")).toBeLessThan(aus.indexOf("main.js"));
    expect(aus).toContain('<script src="shared/js/demo-an.js"></script>\n<script type="module" src="main.js">');
  });
  it("meldet eine Seite ohne main.js", () => {
    expect(() => schreibeUm("<p>x</p>")).toThrow(/main\.js/);
  });
});

describe("pruefeZiel", () => {
  it("lehnt Repo-Wurzel, Quelle und Oberordner ab", () => {
    expect(() => pruefeZiel("/r", "/r/_vorlage", "/r")).toThrow();
    expect(() => pruefeZiel("/r", "/r/_vorlage", "/")).toThrow();
    expect(() => pruefeZiel("/r", "/r/_vorlage", "/r/_vorlage")).toThrow();
    expect(() => pruefeZiel("/r", "/r/_vorlage", "/r/shared")).toThrow();
  });
  it("erlaubt einen fremden Ordner", () => {
    expect(() => pruefeZiel("/r", "/r/_vorlage", "/tmp/x/vorschau")).not.toThrow();
  });
});

describe("pruefeZiel mit echten Ordnern", () => {
  const neu = () => mkdtempSync(join(tmpdir(), "vorschau-test-"));
  it("erlaubt fehlendes und leeres Ziel", () => {
    const d = neu();
    expect(() => pruefeZiel("/r", "/r/_vorlage", join(d, "fehlt/tief"))).not.toThrow();
    expect(() => pruefeZiel("/r", "/r/_vorlage", d)).not.toThrow();
  });
  it("lehnt einen fremden, nicht leeren Ordner ohne Marker ab", () => {
    const d = neu();
    writeFileSync(join(d, "wichtig.txt"), "x");
    expect(() => pruefeZiel("/r", "/r/_vorlage", d)).toThrow(/Marker|nicht leer/);
  });
  it("erlaubt einen nicht leeren Ordner mit Marker", () => {
    const d = neu();
    writeFileSync(join(d, "alt.txt"), "x");
    writeFileSync(join(d, MARKER), "");
    expect(() => pruefeZiel("/r", "/r/_vorlage", d)).not.toThrow();
  });
  it("löst Symlinks auf: Link auf die Repo-Wurzel wird abgelehnt", () => {
    const wurzel = neu();
    const link = join(neu(), "link");
    // „junction“: Ordner-Link, den Windows ohne Sonderrechte erlaubt; andere Systeme ignorieren den Typ.
    symlinkSync(wurzel, link, "junction");
    expect(() => pruefeZiel(wurzel, join(wurzel, "_vorlage"), link)).toThrow(/nicht erlaubt/);
    expect(() => pruefeZiel(wurzel, join(wurzel, "_vorlage"), join(link, "unter"))).toThrow(/nicht erlaubt/);
  });
});

describe("schreibeUmTiefe", () => {
  it("kürzt ../shared/ je nach Tiefe des Unterordners", () => {
    expect(schreibeUmTiefe('import "../shared/js/a.js"', 0)).toBe('import "./shared/js/a.js"');
    expect(schreibeUmTiefe('import "../../shared/js/a.js"', 1)).toBe('import "../shared/js/a.js"');
    expect(schreibeUmTiefe("url(../../../shared/x.png)", 2)).toBe("url(../../shared/x.png)");
  });
});

describe("baue", () => {
  it("schreibt Marker, überschreibt eigenes Ziel und rewritet Unterordner", () => {
    const ziel = join(mkdtempSync(join(tmpdir(), "vorschau-test-")), "v");
    baue("_vorlage", ziel);
    expect(existsSync(join(ziel, MARKER))).toBe(true);
    writeFileSync(join(ziel, "zusatz.txt"), "x");
    baue("_vorlage", ziel);
    expect(existsSync(join(ziel, "zusatz.txt"))).toBe(false);
    expect(readFileSync(join(ziel, "main.js"), "utf8")).not.toContain("../shared/");
  });
  it("lässt e2e weg und nennt Dateien mit / als Trenner", () => {
    const ziel = join(mkdtempSync(join(tmpdir(), "vorschau-test-")), "v");
    const { files } = baue("_vorlage", ziel);
    expect(existsSync(join(ziel, "e2e"))).toBe(false);
    expect(Object.keys(files)).toContain("icons/icon-192.png");
    for (const pfad of Object.keys(files)) expect(pfad).not.toContain("\\");
  });
  it("verweigert ein fremdes Ziel und lässt es unberührt", () => {
    const ziel = mkdtempSync(join(tmpdir(), "vorschau-test-"));
    mkdirSync(join(ziel, "x"));
    expect(() => baue("_vorlage", ziel)).toThrow();
    expect(existsSync(join(ziel, "x"))).toBe(true);
  });
});
