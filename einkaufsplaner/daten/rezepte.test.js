// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { demoTabelle } from "../../shared/js/demo-tabelle.js";
import { ladeRezepte } from "./rezepte.js";

const Z = "2026-01-01T00:00:00Z";
/** @param {string} id @param {object} w */
const zeile = (id, w) => ({ id, erstellt_am: Z, geaendert_am: Z, ...w });
const KOPF = { slug: "", name: "", kurz: null, art: null, gang: null, kcal: null, minuten: null, portionen: 2 };
const rezept = (/** @type {string} */ id, /** @type {object} */ w) =>
  zeile(id, { ...KOPF, quelle: null, merkmale: [], beilage_hinweis: null, phasen: [], tipps: [], beilagen: [], originale: [], ...w });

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

/** Erster vollständiger Stand (die Demo meldet synchron). */
const ersterStand = (/** @type {any} */ rz) =>
  new Promise((fertig) => {
    let gemeldet = false;
    const ende = rz.abo((/** @type {any} */ s) => {
      if (gemeldet) return;
      gemeldet = true;
      queueMicrotask(() => ende());
      fertig(s);
    });
  });

afterEach(() => localStorage.clear());

test("Zutaten gehören zur richtigen Rezept-id und stehen nach pos sortiert", async () => {
  const q = probeQuelle({
    ek_rezepte: [
      rezept("r1", { slug: "a", name: "A", merkmale: ["scharf"], beilage_hinweis: "dazu Brot" }),
      rezept("r2", { slug: "b", name: "B" }),
    ],
    ek_zutaten: [
      zeile("z2", { rezept_id: "r1", pos: 1, menge: "2", text: "Zwei", g: 20, naehrwert_id: "n1", optional: false }),
      zeile("z1", { rezept_id: "r1", pos: 0, menge: "1", text: "Eins", g: null, naehrwert_id: null, optional: true }),
      zeile("z3", { rezept_id: "r2", pos: 0, menge: "", text: "Drei", g: null, naehrwert_id: null, optional: false }),
    ],
  });
  const s = /** @type {any} */ (await ersterStand(ladeRezepte(q)));
  const a = s.rezepte.find((/** @type {any} */ r) => r.id === "r1");
  expect(a.zutaten.map((/** @type {any} */ z) => z.text)).toEqual(["Eins", "Zwei"]);
  expect(a.zutaten[1]).toEqual({ menge: "2", text: "Zwei", g: 20, nw: "n1", optional: false });
  expect(a.zutaten[0].optional).toBe(true);
  expect(a).toMatchObject({ slug: "a", beilageHinweis: "dazu Brot", scharf: true });
  expect(s.rezepte.find((/** @type {any} */ r) => r.id === "r2").zutaten).toHaveLength(1);
});

test("Herz an legt eine Zeile an, Herz aus löscht sie", async () => {
  const q = probeQuelle({ ek_rezepte: [rezept("r1", { slug: "a", name: "A" })] });
  const rz = ladeRezepte(q);
  await rz.herz.setzen("r1", 0, true);
  await rz.herz.setzen("r1", 0, true);
  let s = /** @type {any} */ (await ersterStand(rz));
  expect(await q.tabellen.ek_lieblinge.liste()).toHaveLength(1);
  expect([...s.lieblinge.get("r1")]).toEqual([0]);
  await rz.herz.setzen("r1", 0, false);
  s = await ersterStand(rz);
  expect(await q.tabellen.ek_lieblinge.liste()).toHaveLength(0);
  expect(s.lieblinge.get("r1")).toBeUndefined();
});

test("Herzen, Bilder, Logos, Merkmale und Texte im Stand", async () => {
  const q = probeQuelle({
    ek_herzen: [zeile("h1", { herz: 1, person_id: "p1" })],
    ek_bilder: [zeile("b1", { rezept_id: "r1", asset: "x", fokus_x: 10, fokus_y: 20, quelle: "Q" })],
    ek_logos: [zeile("l1", { kuerzel: "k", name: "K", farbe: null, svg: "", woerter: [], reihenfolge: 0 })],
    ek_merkmale: [zeile("m1", { feld: "scharf", name: "Scharf", symbol: "*", reihenfolge: 0 })],
    ek_einstellungen: [zeile("e1", { schluessel: "regeln", wert: "<p>R</p>" }), zeile("e2", { schluessel: "logo_defs", wert: "<g/>" })],
  });
  const s = /** @type {any} */ (await ersterStand(ladeRezepte(q)));
  expect(s.herzen.get(1)).toBe("p1");
  expect(s.bilder.get("r1")).toMatchObject({ asset: "x", quelle: "Q", fokus: { x: 10, y: 20 } });
  expect(s.logos[0].kuerzel).toBe("k");
  expect(s.merkmale[0].feld).toBe("scharf");
  expect(s.regeln).toBe("<p>R</p>");
  expect(s.logoDefs).toBe("<g/>");
});

test("Bild setzen ändert die vorhandene Zeile des Rezepts statt eine zweite anzulegen", async () => {
  const q = probeQuelle({ ek_bilder: [zeile("b1", { rezept_id: "r1", asset: "x", fokus_x: null, fokus_y: null, quelle: null })] });
  const rz = ladeRezepte(q);
  await ersterStand(rz);
  const anlegen = vi.spyOn(q.tabellen.ek_bilder, "anlegen");
  await rz.bild.setzen("r1", { asset: "y", quelle: "eigenes Foto", fokus: { x: 5, y: 6 } });
  expect(anlegen).not.toHaveBeenCalled();
  expect((await q.tabellen.ek_bilder.liste())[0]).toMatchObject({ asset: "y", fokus_x: 5, fokus_y: 6 });
});

test("Herz zuteilen legt die Zuordnung Herz → Person an", async () => {
  const q = probeQuelle();
  const rz = ladeRezepte(q);
  await rz.herzZuteilen(0, "p2");
  expect(await q.tabellen.ek_herzen.liste()).toMatchObject([{ herz: 0, person_id: "p2" }]);
});
