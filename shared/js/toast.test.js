// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { toast } from "./toast.js";

/** @type {WeakSet<Element>} */
let offen;

// happy-dom kennt das Popover-API nicht: minimaler Ersatz, der den Zustand mitführt.
beforeEach(() => {
  vi.useFakeTimers();
  offen = new WeakSet();
  HTMLElement.prototype.showPopover = function () {
    offen.add(this);
  };
  HTMLElement.prototype.hidePopover = function () {
    offen.delete(this);
  };
});
const sichtbar = () => {
  const el = document.querySelector(".b-toast");
  return !!el && offen.has(el);
};
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

test("Toast trägt role=status und Text", () => {
  toast("Gespeichert");
  const el = document.querySelector(".b-toast");
  expect(el?.getAttribute("role")).toBe("status");
  expect(el?.getAttribute("popover")).toBe("manual");
  expect(sichtbar()).toBe(true);
  expect(el?.textContent).toBe("Gespeichert");
});

test("zwei Toasts hintereinander: nur der neueste ist sichtbar", () => {
  toast("erster");
  toast("zweiter");
  const alle = document.querySelectorAll(".b-toast");
  expect(alle.length).toBe(1);
  expect(alle[0]?.textContent).toBe("zweiter");
});

test("Toast verschwindet nach dauerMs", () => {
  toast("kurz", 1000);
  vi.advanceTimersByTime(999);
  expect(sichtbar()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(sichtbar()).toBe(false);
});

test("Standarddauer 3000 ms", () => {
  toast("standard");
  vi.advanceTimersByTime(2999);
  expect(sichtbar()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(sichtbar()).toBe(false);
});

test("alter Zeitgeber entfernt den neuen Toast nicht vorzeitig", () => {
  toast("alt", 1000);
  vi.advanceTimersByTime(800);
  toast("neu", 1000);
  vi.advanceTimersByTime(300);
  expect(document.querySelector(".b-toast")?.textContent).toBe("neu");
  expect(sichtbar()).toBe(true);
});

test("Live-Region bleibt im Dokument und wird wiederverwendet", () => {
  toast("eins", 100);
  const region = document.querySelector(".b-toast");
  vi.advanceTimersByTime(100);
  expect(document.querySelector(".b-toast")).toBe(region);
  toast("zwei");
  expect(document.querySelector(".b-toast")).toBe(region);
});
