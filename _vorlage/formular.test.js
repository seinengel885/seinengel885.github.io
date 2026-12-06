// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { bearbeite } from "./formular.js";

// happy-dom kennt das Popover-API nicht (der Toast braucht es).
beforeEach(() => {
  HTMLElement.prototype.showPopover = () => {};
  HTMLElement.prototype.hidePopover = () => {};
});
afterEach(() => {
  document.body.innerHTML = "";
});

const feld = () => /** @type {HTMLInputElement} */ (document.querySelector("input[name=titel]"));
const speichernKnopf = () => /** @type {HTMLButtonElement} */ (document.querySelector("[data-speichern]"));
const offen = () => document.querySelector(".b-sheet");

test("Leerer Titel zeigt eine Meldung und speichert nicht", () => {
  const speichern = vi.fn(async () => {});
  bearbeite(null, speichern);
  speichernKnopf().click();
  expect(document.querySelector("[role=alert]")?.textContent).toContain("Titel");
  expect(speichern).not.toHaveBeenCalled();
  expect(offen()).not.toBeNull();
});

test("Zwei schnelle Klicks speichern genau einmal", async () => {
  /** @type {() => void} */
  let fertig = () => {};
  const speichern = vi.fn(() => new Promise((r) => (fertig = () => r(undefined))));
  bearbeite(null, /** @type {any} */ (speichern));
  feld().value = "Probe-Eintrag";
  speichernKnopf().click();
  speichernKnopf().click();
  expect(speichern).toHaveBeenCalledTimes(1);
  expect(speichern).toHaveBeenCalledWith({ titel: "Probe-Eintrag", erinnerung_um: null });
  fertig();
  await vi.waitFor(() => expect(offen()).toBeNull());
});

test("Erfolg schließt das Sheet", async () => {
  bearbeite(null, async () => {});
  feld().value = "Probe-Eintrag";
  speichernKnopf().click();
  await vi.waitFor(() => expect(offen()).toBeNull());
});

test("Fehler beim Speichern bleibt offen, zeigt Meldung und gibt den Knopf frei", async () => {
  bearbeite(null, async () => {
    throw new Error("kaputt");
  });
  feld().value = "Probe-Eintrag";
  speichernKnopf().click();
  await vi.waitFor(() => expect(document.querySelector("[role=alert]")?.textContent).toContain("nicht geklappt"));
  expect(speichernKnopf().disabled).toBe(false);
  expect(offen()).not.toBeNull();
});

test("Löschen nur bei vorhandenem Eintrag", () => {
  bearbeite(null, async () => {}, undefined);
  expect(document.querySelector("[data-loeschen]")).toBeNull();
});

test("Bearbeiten: Titel ändern geht, solange die vergangene Erinnerung unverändert bleibt", async () => {
  const speichern = vi.fn(async () => {});
  const alt = "2020-01-01T08:30:00.000Z";
  bearbeite(/** @type {any} */ ({ id: "x", titel: "Alt", erledigt: false, erinnerung_um: alt }), speichern);
  feld().value = "Neu";
  speichernKnopf().click();
  await vi.waitFor(() => expect(speichern).toHaveBeenCalledWith({ titel: "Neu", erinnerung_um: alt }));
});

test("Bearbeiten: eine neu gesetzte vergangene Erinnerung wird abgelehnt", () => {
  const speichern = vi.fn(async () => {});
  bearbeite(/** @type {any} */ ({ id: "x", titel: "Alt", erledigt: false, erinnerung_um: null }), speichern);
  const zeit = /** @type {HTMLInputElement} */ (document.querySelector("input[name=erinnerung]"));
  zeit.value = "2020-01-01T08:30";
  speichernKnopf().click();
  expect(document.querySelector("[role=alert]")?.textContent).toContain("Vergangenheit");
  expect(speichern).not.toHaveBeenCalled();
});

test("Titelfeld begrenzt die Eingabe auf 200 Zeichen", () => {
  bearbeite(null, async () => {});
  expect(feld().getAttribute("maxlength")).toBe("200");
});

test("Das Erinnerungsfeld erlaubt nur Zeiten ab jetzt (min)", () => {
  bearbeite(null, async () => {});
  const zeit = /** @type {HTMLInputElement} */ (document.querySelector("input[name=erinnerung]"));
  expect(zeit.getAttribute("min")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
});

test("Speichern- und Löschknopf liegen im Fuß des Sheets, nicht im Inhalt", () => {
  bearbeite(
    /** @type {any} */ ({ id: "x", titel: "A", erledigt: false, erinnerung_um: null }),
    async () => {},
    async () => {},
  );
  const sheet = /** @type {HTMLElement} */ (document.querySelector(".b-sheet"));
  expect(sheet.querySelector(":scope > .b-sheet__fuss [data-speichern]")).not.toBeNull();
  expect(sheet.querySelector(":scope > .b-sheet__fuss [data-loeschen]")).not.toBeNull();
  expect(sheet.querySelector(".b-sheet__inhalt [data-speichern]")).toBeNull();
});

test("Fehler nach dem Schließen des Sheets wird per Hinweis gemeldet", async () => {
  /** @type {(e: Error) => void} */
  let scheitern = () => {};
  bearbeite(null, () => new Promise((_ok, nein) => (scheitern = nein)));
  feld().value = "Probe-Eintrag";
  speichernKnopf().click();
  /** @type {HTMLDialogElement} */ (document.querySelector(".b-sheet")).close();
  scheitern(new Error("kaputt"));
  await vi.waitFor(() => expect(document.querySelector(".b-toast")?.textContent).toContain("nicht geklappt"));
});
