import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ladeBegriffe, pruefeText } from "./pruefe-privat.mjs";

// Schlüssel-Muster werden zusammengesetzt, damit diese Datei sich nicht selbst meldet.
const geheim = "sb_" + "secret_abcdefghijklmnop1234";
const privat = "-----BEGIN " + "PRIVATE KEY-----";
const sbp = "sbp_" + "0123456789abcdef0123456789abcdef01234567";
const ecKey = "-----BEGIN EC " + "PRIVATE KEY-----";
const vapid = "VAPID_PRIVATE_" + "KEY=abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG";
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
  it("meldet Supabase-Zugangstoken, EC-Schlüssel und privaten VAPID-Schlüssel", () => {
    for (const t of [sbp, ecKey, vapid]) expect(pruefeText("a.js:1", t, [])[0], t).toMatch(/Schlüssel/);
    expect(pruefeText("a.js:1", "VAPID_PUBLIC_KEY=abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG", [])).toEqual([]);
  });
  it("lässt öffentliche Schlüssel durch", () => {
    expect(pruefeText("a.js:1", jwtAnon, [])).toEqual([]);
    expect(pruefeText("a.js:1", "sb_publishable_n8_Wqz5NlyJW1nTVW_6Vbw_dpiGmWIu", [])).toEqual([]);
  });
});

describe("ladeBegriffe", () => {
  it("wertet eine Liste nur aus Kommentaren und Leerzeilen als fehlend", () => {
    const datei = join(mkdtempSync(join(tmpdir(), "wl-")), "liste.txt");
    writeFileSync(datei, "# nur Kommentar\n\n  \n");
    expect(ladeBegriffe({ PRIVAT_WORTLISTE: datei })).toEqual({ begriffe: [], fehlt: true });
    writeFileSync(datei, "# k\nErika\n");
    expect(ladeBegriffe({ PRIVAT_WORTLISTE: datei })).toEqual({ begriffe: ["erika"], fehlt: false });
  });
  it("meldet eine fehlende Liste", () => {
    expect(ladeBegriffe({ PRIVAT_WORTLISTE: "/nicht/da.txt" }).fehlt).toBe(true);
  });
});

describe("Aufruf", () => {
  it("bricht ohne Wortliste ab, auch außerhalb von CI", () => {
    const lauf = spawnSync(process.execPath, ["tools/pruefe-privat.mjs"], {
      env: { ...process.env, CI: "", PRIVAT_WORTLISTE: "/nicht/da.txt" },
      encoding: "utf8",
    });
    expect(lauf.status).toBe(1);
    expect(lauf.stdout).toContain("Wortliste fehlt");
  });
});
