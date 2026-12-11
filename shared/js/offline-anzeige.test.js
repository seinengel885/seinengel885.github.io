// @vitest-environment happy-dom
import { expect, test } from "vitest";
import { zeigeOffline } from "./offline-anzeige.js";

/** Status mit von Hand gesetzten Werten. */
function statusMit(/** @type {{ online: boolean, wartend: number }} */ start) {
  /** @type {((s: { online: boolean, wartend: number }) => void)[]} */
  const hoerer = [];
  return {
    wartend: async () => start.wartend,
    abo: (/** @type {any} */ cb) => {
      hoerer.push(cb);
      cb(start);
      return () => hoerer.splice(hoerer.indexOf(cb), 1);
    },
    setze: (/** @type {{ online: boolean, wartend: number }} */ s) => {
      for (const cb of hoerer) cb(s);
    },
    hoerer,
  };
}

test("online und nichts wartend: unsichtbar", () => {
  const ziel = document.createElement("div");
  zeigeOffline(ziel, statusMit({ online: true, wartend: 0 }));
  expect(ziel.classList.contains("b-offline")).toBe(true);
  expect(ziel.hidden).toBe(true);
});

test("offline: sichtbar mit Symbol", () => {
  const ziel = document.createElement("div");
  zeigeOffline(ziel, statusMit({ online: false, wartend: 0 }));
  expect(ziel.hidden).toBe(false);
  expect(ziel.querySelector("svg")).not.toBeNull();
});

test("3 wartende Änderungen: Zahl im Text, Änderungen folgen, Ende löst das Abo", () => {
  const status = statusMit({ online: true, wartend: 3 });
  const ziel = document.createElement("div");
  const ende = zeigeOffline(ziel, status);
  expect(ziel.hidden).toBe(false);
  expect(ziel.textContent).toContain("3");
  status.setze({ online: true, wartend: 0 });
  expect(ziel.hidden).toBe(true);
  ende();
  expect(status.hoerer).toHaveLength(0);
});
