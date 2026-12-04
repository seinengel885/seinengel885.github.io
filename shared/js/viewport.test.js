// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test } from "vitest";
import { folgeTastatur } from "./viewport.js";

/** @type {any} */
let vv;

beforeEach(() => {
  vv = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
  Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
  Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
});
afterEach(() => {
  Object.defineProperty(window, "visualViewport", { value: undefined, configurable: true });
});

test("ohne Tastatur: kb 0, Höhe des sichtbaren Bereichs", () => {
  const el = document.createElement("div");
  folgeTastatur(el);
  expect(el.style.getPropertyValue("--kb")).toBe("0px");
  expect(el.style.getPropertyValue("--vv-hoehe")).toBe("800px");
});

test("Tastatur offen: kb = innerHeight - Höhe - Versatz, bei resize und scroll", () => {
  const el = document.createElement("div");
  folgeTastatur(el);
  vv.height = 500;
  vv.dispatchEvent(new Event("resize"));
  expect(el.style.getPropertyValue("--kb")).toBe("300px");
  expect(el.style.getPropertyValue("--vv-hoehe")).toBe("500px");
  vv.offsetTop = 40;
  vv.dispatchEvent(new Event("scroll"));
  expect(el.style.getPropertyValue("--kb")).toBe("260px");
  expect(el.style.getPropertyValue("--vv-oben")).toBe("40px");
});

test("unter 60 px zählt nicht als Tastatur", () => {
  const el = document.createElement("div");
  folgeTastatur(el);
  vv.height = 760;
  vv.dispatchEvent(new Event("resize"));
  expect(el.style.getPropertyValue("--kb")).toBe("0px");
});

test("Beenden entfernt die Hörer", () => {
  const el = document.createElement("div");
  const ende = folgeTastatur(el);
  ende();
  vv.height = 400;
  vv.dispatchEvent(new Event("resize"));
  expect(el.style.getPropertyValue("--kb")).toBe("0px");
});
