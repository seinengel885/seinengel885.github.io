import { describe, expect, it } from "vitest";
import { pruefeEintrag, sortiere, zeitText } from "./eintrag-logik.js";

const jetzt = new Date("2026-12-04T10:00:00+01:00");

describe("pruefeEintrag", () => {
  it("verlangt einen Titel", () => {
    expect(pruefeEintrag({ titel: "   " }, jetzt)).toBe("Bitte einen Titel eingeben.");
  });
  it("begrenzt den Titel auf 200 Zeichen", () => {
    expect(pruefeEintrag({ titel: "x".repeat(201) }, jetzt)).toBe("Der Titel ist zu lang (höchstens 200 Zeichen).");
    expect(pruefeEintrag({ titel: "x".repeat(200) }, jetzt)).toBeNull();
  });
  it("zählt Zeichen, nicht UTF-16-Einheiten (Emoji)", () => {
    expect(pruefeEintrag({ titel: "😀".repeat(200) }, jetzt)).toBeNull();
    expect(pruefeEintrag({ titel: "😀".repeat(201) }, jetzt)).toMatch(/zu lang/);
  });
  it("lehnt eine Erinnerung in der Vergangenheit ab", () => {
    expect(pruefeEintrag({ titel: "a", erinnerung_um: "2026-12-04T09:59:00+01:00" }, jetzt)).toBe(
      "Die Erinnerung liegt in der Vergangenheit.",
    );
  });
  it("lässt eine unveränderte, schon vergangene Erinnerung beim Bearbeiten zu", () => {
    const alt = "2026-12-04T09:59:00+01:00";
    expect(pruefeEintrag({ titel: "neu", erinnerung_um: alt }, jetzt, alt)).toBeNull();
  });
  it("verlangt bei geänderter Erinnerung weiterhin die Zukunft", () => {
    const alt = "2026-12-04T09:00:00+01:00";
    expect(pruefeEintrag({ titel: "a", erinnerung_um: "2026-12-04T09:59:00+01:00" }, jetzt, alt)).toBe(
      "Die Erinnerung liegt in der Vergangenheit.",
    );
  });
  it("akzeptiert fehlende oder künftige Erinnerung", () => {
    expect(pruefeEintrag({ titel: "a", erinnerung_um: null }, jetzt)).toBeNull();
    expect(pruefeEintrag({ titel: "a" }, jetzt)).toBeNull();
    expect(pruefeEintrag({ titel: "a", erinnerung_um: "2026-12-04T10:01:00+01:00" }, jetzt)).toBeNull();
  });
});

describe("sortiere", () => {
  it("stellt Offenes vor Erledigtes, dann Erinnerung aufsteigend, ohne Zeit zuletzt", () => {
    const z = [
      { id: "1", erledigt: true },
      { id: "2", erledigt: false, erinnerung_um: null },
      { id: "3", erledigt: false, erinnerung_um: "2026-12-05T08:00:00Z" },
    ];
    expect(sortiere(z).map((x) => x.id)).toEqual(["3", "2", "1"]);
  });
  it("behandelt ein fehlendes erledigt wie offen", () => {
    const z = [{ id: "fertig", erledigt: true }, { id: "neu" }];
    expect(sortiere(z).map((x) => x.id)).toEqual(["neu", "fertig"]);
  });
  it("ordnet bei gleicher Erinnerung nach erstellt_am und verändert die Eingabe nicht", () => {
    const z = [
      { id: "b", erledigt: false, erstellt_am: "2026-12-02T00:00:00Z" },
      { id: "a", erledigt: false, erstellt_am: "2026-12-01T00:00:00Z" },
    ];
    expect(sortiere(z).map((x) => x.id)).toEqual(["a", "b"]);
    expect(z[0].id).toBe("b");
  });
});

describe("zeitText", () => {
  it("nennt heute und morgen mit Uhrzeit in Berliner Zeit", () => {
    expect(zeitText("2026-12-04T13:30:00Z", jetzt)).toBe("heute 14:30");
    expect(zeitText("2026-12-05T07:00:00Z", jetzt)).toBe("morgen 08:00");
  });
  it("nennt sonst Wochentag und Datum", () => {
    expect(zeitText("2026-12-11T08:00:00Z", jetzt)).toBe("Fr 11.12. 09:00");
    expect(zeitText("2026-12-06T08:00:00Z", jetzt)).toBe("So 06.12. 09:00");
  });
});
