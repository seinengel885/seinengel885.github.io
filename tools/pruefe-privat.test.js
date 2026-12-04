import { describe, expect, it } from "vitest";
import { ladeBegriffe, pruefeText } from "./pruefe-privat.mjs";

// Schlüssel-Muster werden zusammengesetzt, damit diese Datei sich nicht selbst meldet.
const geheim = "sb_" + "secret_abcdefghijklmnop1234";
const privat = "-----BEGIN " + "PRIVATE KEY-----";
const jwtAdmin = "eyJhbGciOiJIUzI1NiJ9." + "eyJyb2xlIjoic2VydmljZV9yb2xlIn0" + ".x";
const jwtAnon = "eyJhbGciOiJIUzI1NiJ9." + "eyJyb2xlIjoiYW5vbiJ9" + ".x";

describe("pruefeText", () => {
  it("meldet einen persönlichen Begriff", () => {
    expect(pruefeText("a.js:1", "Hallo Erika", ["erika"])).toEqual(["a.js:1 persönlicher Begriff „erika“"]);
  });
  it("meldet nur ganze Wörter", () => {
    expect(pruefeText("a.js:1", "Amerikaner", ["erika"])).toEqual([]);
  });
  it("meldet geheime Schlüssel", () => {
    expect(pruefeText("a.js:1", geheim, [])[0]).toMatch(/Schlüssel/);
    expect(pruefeText("a.js:1", privat, [])[0]).toMatch(/Schlüssel/);
    expect(pruefeText("a.js:1", jwtAdmin, [])[0]).toMatch(/Schlüssel/);
  });
  it("lässt öffentliche Schlüssel durch", () => {
    expect(pruefeText("a.js:1", jwtAnon, [])).toEqual([]);
    expect(pruefeText("a.js:1", "sb_publishable_n8_Wqz5NlyJW1nTVW_6Vbw_dpiGmWIu", [])).toEqual([]);
  });
});

describe("ladeBegriffe", () => {
  it("meldet eine fehlende Liste", () => {
    expect(ladeBegriffe({ PRIVAT_WORTLISTE: "/nicht/da.txt" }).fehlt).toBe(true);
  });
});
