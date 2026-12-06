import { describe, expect, it } from "vitest";
import { pruefeZiel, schreibeUm } from "./vorschau-app.mjs";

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
