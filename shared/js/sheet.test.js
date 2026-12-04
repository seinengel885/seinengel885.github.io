// @vitest-environment happy-dom
import { afterEach, expect, test } from "vitest";
import { h } from "./dom.js";
import { oeffneSheet } from "./sheet.js";

afterEach(() => {
  document.body.innerHTML = "";
});

test("Sheet zeigt Inhalt und Titel", () => {
  oeffneSheet(h("p", {}, "Probe"), { titel: "Probe-Titel" });
  const sheet = document.querySelector(".b-sheet");
  expect(sheet?.textContent).toContain("Probe");
  expect(sheet?.textContent).toContain("Probe-Titel");
});

test("Esc schließt das Sheet und entfernt es aus dem DOM", () => {
  oeffneSheet(h("p", {}, "Probe"));
  const sheet = document.querySelector(".b-sheet");
  sheet?.dispatchEvent(new Event("cancel", { cancelable: true }));
  sheet?.dispatchEvent(new Event("close"));
  expect(document.querySelector(".b-sheet")).toBeNull();
});

test("Tipp auf den Hintergrund schließt", () => {
  oeffneSheet(h("p", {}, "Probe"));
  document.querySelector(".b-sheet")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(document.querySelector(".b-sheet")).toBeNull();
});

test("Tipp in den Inhalt schließt nicht", () => {
  const knopf = h("button", {}, "x");
  oeffneSheet(knopf);
  knopf.click();
  expect(document.querySelector(".b-sheet")).not.toBeNull();
});

test("Fokus kehrt zum vorherigen Element zurück, ohne preventScroll", () => {
  const knopf = h("button", {}, "Auslöser");
  document.body.append(knopf);
  knopf.focus();
  /** @type {(FocusOptions | undefined)[]} */
  const aufrufe = [];
  const original = knopf.focus.bind(knopf);
  knopf.focus = (opt) => {
    aufrufe.push(opt);
    original(opt);
  };
  const sheet = oeffneSheet(h("input", {}));
  document.querySelector("input")?.focus();
  sheet.schliessen();
  expect(document.activeElement).toBe(knopf);
  expect(aufrufe.length).toBe(1);
  expect(aufrufe[0]?.preventScroll).toBeUndefined();
});

test("schliessen ist wiederholbar", () => {
  const sheet = oeffneSheet(h("p", {}, "Probe"));
  sheet.schliessen();
  expect(() => sheet.schliessen()).not.toThrow();
  expect(document.querySelector(".b-sheet")).toBeNull();
});
