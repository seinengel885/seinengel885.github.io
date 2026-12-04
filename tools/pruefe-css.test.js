import { describe, expect, it } from "vitest";
import { pruefeCss, pruefeHtml } from "./pruefe-css.mjs";

const baustein = "shared/css/bausteine/knopf.css";

describe("pruefeCss", () => {
  it("meldet Farbwerte außerhalb der Tokens", () => {
    expect(pruefeCss(baustein, ".b-knopf{color:#fff}")).toEqual(["shared/css/bausteine/knopf.css:1 Farbe statt var(--…): #fff"]);
    expect(pruefeCss(baustein, ".b-knopf{color:rgb(0,0,0)}")[0]).toMatch(/Farbe/);
    expect(pruefeCss(baustein, ".b-knopf{color:hsl(10 20% 30%)}")[0]).toMatch(/Farbe/);
  });
  it("meldet Längenwerte außerhalb der Tokens", () => {
    expect(pruefeCss(baustein, ".b-knopf{padding:12px}")[0]).toMatch(/Wert/);
    expect(pruefeCss(baustein, ".b-knopf{font-size:1.2rem}")[0]).toMatch(/Wert/);
    expect(pruefeCss(baustein, ".b-knopf{gap:2em}")[0]).toMatch(/Wert/);
  });
  it("meldet negative Längen, Farbnamen und neue Farbfunktionen", () => {
    expect(pruefeCss(baustein, ".b-knopf{margin:-12px}")[0]).toMatch(/Wert.*-12px/);
    expect(pruefeCss(baustein, ".b-knopf{margin:0 -0.5rem}")[0]).toMatch(/-0.5rem/);
    for (const w of ["color:white", "background:red", "border:1px solid black", "box-shadow:0 0 var(--r) tan"]) {
      expect(pruefeCss(baustein, `.b-knopf{${w}}`)[0], w).toMatch(/Farbe/);
    }
    for (const w of ["oklch(50% 0.1 20)", "oklab(1 0 0)", "lab(1 0 0)", "lch(1 0 0)", "hwb(1 0% 0%)", "color-mix(in srgb, red, blue)"]) {
      expect(pruefeCss(baustein, `.b-knopf{color:${w}}`)[0], w).toMatch(/Farbe/);
    }
  });
  it("lässt transparent, currentColor, inherit, Variablen und Texte zu", () => {
    const css = '.b-knopf{color:inherit;background:transparent;border-color:currentColor;fill:var(--red);content:"red"}';
    expect(pruefeCss(baustein, css)).toEqual([]);
    expect(pruefeCss(baustein, ".b-knopf{background:url(a.svg#red) var(--flaeche)}")).toEqual([]);
  });
  it("erfasst verschachtelte Deklarationen", () => {
    const css = ".b-knopf{\n  padding:12px;\n  &:hover{color:var(--x)}\n  margin:3px}";
    expect(pruefeCss(baustein, css).map((m) => m.split(" ")[0])).toEqual([
      "shared/css/bausteine/knopf.css:2",
      "shared/css/bausteine/knopf.css:4",
    ]);
  });
  it("lässt 0, 1px und Variablen zu", () => {
    expect(pruefeCss(baustein, ".b-knopf{border:1px solid var(--linie);padding:0}")).toEqual([]);
  });
  it("lässt tokens.css frei", () => {
    expect(pruefeCss("shared/css/tokens.css", ":root{--akzent:#2f7a4a;--abst-2:8px}")).toEqual([]);
  });
  it("nimmt Media-Köpfe aus", () => {
    expect(pruefeCss(baustein, "@media (min-width:600px){.b-knopf{gap:var(--abst-2)}}")).toEqual([]);
  });
  it("ignoriert Kommentare und zählt Zeilen", () => {
    expect(pruefeCss(baustein, "/* #fff 12px */\n.b-knopf{\n  color:var(--text);\n  margin:3px}")).toEqual([
      "shared/css/bausteine/knopf.css:4 Wert statt var(--…): 3px",
    ]);
  });
  it("verlangt das Präfix b- bei Bausteinen", () => {
    expect(pruefeCss(baustein, ".knopf{}")[0]).toMatch(/Präfix/);
  });
  it("setzt ohne Präfix keine Regel für App-CSS an", () => {
    expect(pruefeCss("_vorlage/app.css", ".knopf{}")).toEqual([]);
  });
  it("verlangt das app.json-Präfix in App-CSS", () => {
    expect(pruefeCss("todo/app.css", ".knopf{}", "td-")[0]).toMatch(/Präfix/);
    expect(pruefeCss("todo/app.css", ".td-knopf .b-x{}", "td-")).toHaveLength(1);
  });
  it("prüft nur Klassen in Selektoren, nicht in at-Regeln", () => {
    expect(pruefeCss(baustein, "@keyframes dreh{from{opacity:0}to{opacity:1}}")).toEqual([]);
  });
});

describe("pruefeHtml", () => {
  it("meldet Inline-Script, Inline-Style und style-Attribut", () => {
    expect(pruefeHtml("_vorlage/index.html", "<script>alert(1)</script>")[0]).toMatch(/Inline/);
    expect(pruefeHtml("_vorlage/index.html", "<style>p{}</style>")[0]).toMatch(/Inline/);
    expect(pruefeHtml("_vorlage/index.html", '<p style="color:red">')[0]).toMatch(/Inline/);
  });
  it("meldet on…-Attribute und javascript:-URLs", () => {
    expect(pruefeHtml("a.html", '<button onclick="x()">')[0]).toMatch(/on…/);
    expect(pruefeHtml("a.html", "<a href='javascript:x()'>")[0]).toMatch(/javascript:/);
    expect(pruefeHtml("a.html", '<a href=" JavaScript:x()">')[0]).toMatch(/javascript:/);
    expect(pruefeHtml("a.html", '<a href="seite.html" data-online="1">')).toEqual([]);
  });
  it("lässt Script mit src zu und zählt Zeilen", () => {
    expect(pruefeHtml("_vorlage/index.html", '<script type="module" src="main.js"></script>')).toEqual([]);
    expect(pruefeHtml("a.html", "<p>\n<script>x</script>")).toEqual(["a.html:2 Inline-JS/CSS: <script> ohne src"]);
  });
});
