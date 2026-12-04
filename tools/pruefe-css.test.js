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
    expect(pruefeCss(baustein, "/* #fff 12px */\n.b-knopf{\n  color:red;\n  margin:3px}")).toEqual([
      "shared/css/bausteine/knopf.css:4 Wert statt var(--…): 3px",
    ]);
  });
  it("verlangt das Präfix b- bei Bausteinen", () => {
    expect(pruefeCss(baustein, ".knopf{}")[0]).toMatch(/Präfix/);
  });
  it("verlangt das Präfix vl- in der Vorlage", () => {
    expect(pruefeCss("_vorlage/app.css", ".knopf{}")[0]).toMatch(/Präfix/);
    expect(pruefeCss("_vorlage/app.css", ".vl-knopf:hover{}")).toEqual([]);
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
  it("lässt Script mit src zu und zählt Zeilen", () => {
    expect(pruefeHtml("_vorlage/index.html", '<script type="module" src="main.js"></script>')).toEqual([]);
    expect(pruefeHtml("a.html", "<p>\n<script>x</script>")).toEqual(["a.html:2 Inline-JS/CSS: <script> ohne src"]);
  });
});
