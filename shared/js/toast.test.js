// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { toast } from "./toast.js";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

test("Toast trägt role=status und Text", () => {
  toast("Gespeichert");
  const el = document.querySelector(".b-toast");
  expect(el?.getAttribute("role")).toBe("status");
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
  expect(document.querySelector(".b-toast")).not.toBeNull();
  vi.advanceTimersByTime(1);
  expect(document.querySelector(".b-toast")).toBeNull();
});

test("Standarddauer 3000 ms", () => {
  toast("standard");
  vi.advanceTimersByTime(2999);
  expect(document.querySelector(".b-toast")).not.toBeNull();
  vi.advanceTimersByTime(1);
  expect(document.querySelector(".b-toast")).toBeNull();
});

test("alter Zeitgeber entfernt den neuen Toast nicht vorzeitig", () => {
  toast("alt", 1000);
  vi.advanceTimersByTime(800);
  toast("neu", 1000);
  vi.advanceTimersByTime(300);
  expect(document.querySelector(".b-toast")?.textContent).toBe("neu");
});
