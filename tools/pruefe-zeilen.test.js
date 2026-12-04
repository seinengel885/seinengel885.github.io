import { describe, expect, it } from "vitest";
import { pruefeZeilen } from "./pruefe-zeilen.mjs";

describe("pruefeZeilen", () => {
  it("meldet Dateien über der Grenze", () => {
    expect(pruefeZeilen([{ pfad: "shared/js/a.js", zeilen: 301 }], {})).toEqual(["shared/js/a.js:301 mehr als 300 Zeilen"]);
  });
  it("lässt Dateien bis zur Grenze durch", () => {
    expect(pruefeZeilen([{ pfad: "shared/js/a.js", zeilen: 300 }], {})).toEqual([]);
  });
  it("erlaubt Altbestand bis zur eingetragenen Zeilenzahl", () => {
    expect(pruefeZeilen([{ pfad: "shared/backend.js", zeilen: 400 }], { "shared/backend.js": 410 })).toEqual([]);
  });
  it("meldet Altbestand, der über seine Ausnahme gewachsen ist", () => {
    const meldungen = pruefeZeilen([{ pfad: "shared/backend.js", zeilen: 420 }], { "shared/backend.js": 410 });
    expect(meldungen).toHaveLength(1);
    expect(meldungen[0]).toMatch(/gewachsen/);
  });
  it("nimmt eine andere Grenze an", () => {
    expect(pruefeZeilen([{ pfad: "a.js", zeilen: 11 }], {}, 10)).toEqual(["a.js:11 mehr als 10 Zeilen"]);
  });
});
