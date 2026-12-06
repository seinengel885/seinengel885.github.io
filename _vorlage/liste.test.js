// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { zeigeListe } from "./liste.js";

afterEach(() => {
  document.body.innerHTML = "";
});

/** @param {Partial<import("../shared/types/db.js").Tables<"vorlage_eintraege">>} [z] */
const zeile = (z = {}) => ({
  id: "z1",
  erstellt_am: "2026-12-01T08:00:00Z",
  geaendert_am: "2026-12-01T08:00:00Z",
  geaendert_von: null,
  titel: "Probe",
  erledigt: false,
  erinnerung_um: null,
  ...z,
});
const aktionen = () => ({ abhaken: vi.fn(), bearbeiten: vi.fn() });

test("Titel wird als Text gezeigt, nicht als HTML", () => {
  const ziel = document.body.appendChild(document.createElement("div"));
  zeigeListe(ziel, [zeile({ titel: "<img src=x onerror=alert(1)>" })], aktionen());
  expect(ziel.querySelector("img")).toBeNull();
  expect(ziel.textContent).toContain("<img src=x onerror=alert(1)>");
});

test("Erledigte Einträge tragen vl-erledigt", () => {
  const ziel = document.body.appendChild(document.createElement("div"));
  zeigeListe(ziel, [zeile({ id: "a", erledigt: true }), zeile({ id: "b" })], aktionen());
  expect(ziel.querySelectorAll(".vl-erledigt")).toHaveLength(1);
});

test("Tipp auf den Haken ruft abhaken(id, true)", async () => {
  const ziel = document.body.appendChild(document.createElement("div"));
  const a = aktionen();
  zeigeListe(ziel, [zeile()], a);
  /** @type {HTMLInputElement} */ (ziel.querySelector("input[type=checkbox]")).click();
  await vi.waitFor(() => expect(a.abhaken).toHaveBeenCalledWith("z1", true));
});

test("Tipp auf den Titel ruft bearbeiten(zeile)", () => {
  const ziel = document.body.appendChild(document.createElement("div"));
  const a = aktionen();
  const z = zeile();
  zeigeListe(ziel, [z], a);
  /** @type {HTMLElement} */ (ziel.querySelector(".vl-titel")).click();
  expect(a.bearbeiten).toHaveBeenCalledWith(z);
});

test("Leere Liste zeigt den Leertext", () => {
  const ziel = document.body.appendChild(document.createElement("div"));
  zeigeListe(ziel, [], aktionen());
  expect(ziel.textContent).toContain("Noch nichts eingetragen.");
});

test("Fehlgeschlagenes Abhaken stellt den Haken zurück", async () => {
  const ziel = document.body.appendChild(document.createElement("div"));
  const a = { abhaken: vi.fn(() => Promise.reject(new Error("kaputt"))), bearbeiten: vi.fn() };
  zeigeListe(ziel, [zeile()], a);
  const haken = /** @type {HTMLInputElement} */ (ziel.querySelector("input[type=checkbox]"));
  haken.click();
  expect(haken.checked).toBe(true);
  await vi.waitFor(() => expect(haken.checked).toBe(false));
});

test("Erfolgreiches Abhaken lässt den Haken stehen", async () => {
  const ziel = document.body.appendChild(document.createElement("div"));
  const a = { abhaken: vi.fn(() => Promise.resolve()), bearbeiten: vi.fn() };
  zeigeListe(ziel, [zeile()], a);
  const haken = /** @type {HTMLInputElement} */ (ziel.querySelector("input[type=checkbox]"));
  haken.click();
  await new Promise((r) => setTimeout(r));
  expect(haken.checked).toBe(true);
});

test("Synchron werfendes Abhaken stellt den Haken zurück", async () => {
  const ziel = document.body.appendChild(document.createElement("div"));
  const a = {
    abhaken: vi.fn(() => {
      throw new Error("sofort kaputt");
    }),
    bearbeiten: vi.fn(),
  };
  zeigeListe(ziel, [zeile()], a);
  const haken = /** @type {HTMLInputElement} */ (ziel.querySelector("input[type=checkbox]"));
  haken.click();
  await vi.waitFor(() => expect(haken.checked).toBe(false));
});
