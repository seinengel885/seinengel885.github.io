// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { demoTabelle } from "../../shared/js/demo-tabelle.js";
import { erfahrungAusZeile, ladePlan, tagAusZeile, tagInZeile } from "./plan.js";

const Z = "2026-01-01T00:00:00Z";
const TAG = {
  datum: "2026-03-04",
  gericht: "Suppe",
  notiz: "früh",
  rezept_id: "r1",
  tags: ["Gäste"],
  joker: false,
  reihenfolge: 0,
  bewertung: "gut",
  kommentar: "lecker",
  info: "Besuch",
};

/** @param {Record<string, any[]>} start */
function probeQuelle(start = {}) {
  /** @type {Record<string, any>} */
  const tabellen = {};
  return {
    tabellen,
    tabelle(/** @type {string} */ name, /** @type {any} */ opt) {
      tabellen[name] ??= Object.assign(demoTabelle(name, start[name] ?? []), { opt });
      return tabellen[name];
    },
  };
}

afterEach(() => localStorage.clear());

test("Tag: Abbildung hin und zurück verlustfrei", () => {
  const z = { id: "t1", erstellt_am: Z, geaendert_am: Z, ...TAG };
  const alt = tagAusZeile(z);
  expect(alt).toMatchObject({ id: "t1", date: "2026-03-04", dish: "Suppe", recipe: "r1", rating: "gut" });
  expect(tagInZeile(alt)).toEqual(TAG);
});

test("Tag: fehlende Felder werden Standardwerte (setzen ersetzt den ganzen Tag)", () => {
  expect(tagInZeile({ date: "2026-03-05" })).toEqual({
    datum: "2026-03-05",
    gericht: "",
    notiz: "",
    rezept_id: null,
    tags: [],
    joker: false,
    reihenfolge: 0,
    bewertung: null,
    kommentar: "",
    info: null,
  });
});

test("Erfahrung: Felder der Oberfläche", () => {
  const e = erfahrungAusZeile({
    id: "e1",
    erstellt_am: Z,
    geaendert_am: Z,
    kategorie: "K",
    titel: "T",
    text: "x",
    bewertung: "ok",
    woche: 2,
    reihenfolge: 3,
    kat_reihenfolge: 4,
  });
  expect(e).toEqual({ id: "e1", kategorie: "K", titel: "T", text: "x", bew: "ok", woche: 2, order: 3, catOrder: 4 });
});

test("Verschieben eines Tages schreibt nur geänderte Felder", async () => {
  const q = probeQuelle({ ek_tage: [{ id: "t1", erstellt_am: Z, geaendert_am: Z, ...TAG }] });
  const plan = ladePlan(q);
  const t = q.tabellen.ek_tage;
  const aendern = vi.spyOn(t, "aendern");
  const anlegen = vi.spyOn(t, "anlegen");
  const alt = tagAusZeile((await t.liste())[0]);
  await plan.tag.setzen("t1", { ...alt, dish: "Reste", recipe: "" });
  expect(anlegen).not.toHaveBeenCalled();
  expect(aendern).toHaveBeenCalledWith("t1", { gericht: "Reste", rezept_id: null });
});

test("Neuer Tag wird angelegt, unveränderter nicht geschrieben", async () => {
  const q = probeQuelle({ ek_tage: [{ id: "t1", erstellt_am: Z, geaendert_am: Z, ...TAG }] });
  const plan = ladePlan(q);
  const t = q.tabellen.ek_tage;
  const aendern = vi.spyOn(t, "aendern");
  await plan.tag.setzen("t1", tagAusZeile((await t.liste())[0]));
  expect(aendern).not.toHaveBeenCalled();
  await plan.tag.setzen("t2", { date: "2026-03-06", dish: "Brot" });
  expect((await t.liste()).find((/** @type {any} */ z) => z.id === "t2")).toMatchObject({ gericht: "Brot" });
});

test("Regeln: Reihenfolge harmlos", () => {
  const q = probeQuelle();
  ladePlan(q);
  expect(q.tabellen.ek_tage.opt.regeln).toEqual({ harmlos: ["reihenfolge"] });
  expect(q.tabellen.ek_erfahrungen.opt.regeln).toEqual({ harmlos: ["reihenfolge", "kat_reihenfolge"] });
});

test("Zweimal setzen für einen neuen Tag legt ihn nur einmal an", async () => {
  const q = probeQuelle();
  const plan = ladePlan(q);
  const anlegen = vi.spyOn(q.tabellen.ek_tage, "anlegen");
  await plan.tag.setzen("t9", { date: "2026-03-07", dish: "A" });
  await plan.tag.setzen("t9", { date: "2026-03-07", dish: "B" });
  expect(anlegen).toHaveBeenCalledTimes(1);
});
