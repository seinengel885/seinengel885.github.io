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

test("Sheet ist ein modales Dialogfenster", () => {
  oeffneSheet(h("p", {}, "Probe"));
  expect(/** @type {HTMLDialogElement} */ (document.querySelector(".b-sheet")).open).toBe(true);
});

test("Schließt der Browser den Dialog (Esc), verschwindet das Sheet aus dem DOM", () => {
  oeffneSheet(h("p", {}, "Probe"));
  /** @type {HTMLDialogElement} */ (document.querySelector(".b-sheet")).close();
  expect(document.querySelector(".b-sheet")).toBeNull();
});

test("Sheet folgt der Tastatur über visualViewport", () => {
  const vv = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
  Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
  Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
  const sheet = oeffneSheet(h("p", {}, "Probe"));
  const el = /** @type {HTMLElement} */ (document.querySelector(".b-sheet"));
  vv.height = 500;
  vv.dispatchEvent(new Event("resize"));
  expect(el.style.getPropertyValue("--kb")).toBe("300px");
  sheet.schliessen();
  Object.defineProperty(window, "visualViewport", { value: undefined, configurable: true });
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

test("fuss liegt als .b-sheet__fuss neben dem Inhalt, nicht darin", () => {
  oeffneSheet(h("p", {}, "Probe"), { fuss: h("button", {}, "Ok") });
  const sheet = /** @type {HTMLElement} */ (document.querySelector(".b-sheet"));
  const fuss = sheet.querySelector(":scope > .b-sheet__fuss");
  expect(fuss?.textContent).toBe("Ok");
  expect(sheet.querySelector(".b-sheet__inhalt .b-sheet__fuss")).toBeNull();
  expect(fuss?.previousElementSibling?.className).toBe("b-sheet__inhalt");
});

test("ohne fuss gibt es keinen Fuß", () => {
  oeffneSheet(h("p", {}, "Probe"));
  expect(document.querySelector(".b-sheet__fuss")).toBeNull();
});
