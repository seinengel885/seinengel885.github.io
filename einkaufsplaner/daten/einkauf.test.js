// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { demoTabelle } from "../../shared/js/demo-tabelle.js";
import {
  alsFelder,
  alsItem,
  auftragAusfuehren,
  ladeEinkauf,
  ordneLogos,
} from "./einkauf.js";

const Z = "2026-01-01T00:00:00Z";
/** @param {string} id @param {object} w */
const zeile = (id, w) => ({ id, erstellt_am: Z, geaendert_am: Z, ...w });

/** Quelle aus Demo-Tabellen; merkt sich die Tabellen, damit Tests sie nachsehen können. */
function probeQuelle(start = {}) {
  /** @type {Record<string, any>} */
  const tabellen = {};
  return {
    tabellen,
    tabelle(/** @type {string} */ name, /** @type {any} */ opt) {
      tabellen[name] ??= Object.assign(
        demoTabelle(name, /** @type {any} */ (start)[name] ?? []),
        { opt },
      );
      return tabellen[name];
    },
  };
}

/** Wartet auf den ersten vollständigen Stand (die Demo meldet synchron). */
const ersterStand = (/** @type {any} */ ek) =>
  new Promise((fertig) => {
    let gemeldet = false;
    const ende = ek.abo((/** @type {any} */ s) => {
      if (gemeldet) return;
      gemeldet = true;
      queueMicrotask(() => ende());
      fertig(s);
    });
  });

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("cfg aus Zeilen: Vorschläge mit Logos, feste Zuordnung mit !", async () => {
  const q = probeQuelle({
    ek_vorschlaege: [
      zeile("v1", { kategorie: "Vorrat", name: "Reis", logos: ["bio"] }),
    ],
    ek_zuordnungen: [
      zeile("z1", {
        kategorie: "Vorrat",
        wort: "dose",
        fest: true,
        logos: ["angebot"],
      }),
      zeile("z2", {
        kategorie: "Vorrat",
        wort: "mehl",
        fest: false,
        logos: [],
      }),
    ],
    ek_vorrat: [zeile("r1", { wort: "Salz" })],
    ek_einheiten: [zeile("e1", { wort: "Dose" })],
  });
  const s = /** @type {any} */ (await ersterStand(ladeEinkauf(q)));
  expect(s.cfg.merk).toEqual({ Vorrat: ["Reis"] });
  expect(s.cfg.merkLb).toEqual({ Vorrat: { reis: ["bio"] } });
  expect(s.cfg.kategorien).toEqual({ Vorrat: ["dose!", "mehl"] });
  expect(s.cfg.zuoLb).toEqual({ Vorrat: { dose: ["angebot"] } });
  expect(s.cfg.vorrat).toEqual(["Salz"]);
  expect(s.cfg.einheiten).toEqual(["Dose"]);
});

test("Regeln: Einträge sicher abgehakt=false, übrige nur harmlose Reihenfolge", () => {
  const q = probeQuelle();
  ladeEinkauf(q);
  expect(q.tabellen.ek_eintraege.opt.regeln).toEqual({
    sicher: { abgehakt: false },
    harmlos: ["reihenfolge"],
  });
  expect(q.tabellen.ek_vorschlaege.opt.regeln).toEqual({
    harmlos: ["reihenfolge"],
  });
});

test("vorschlag.umbenennen ändert nur eine Zeile", async () => {
  const q = probeQuelle({
    ek_vorschlaege: [
      zeile("v1", { kategorie: "Vorrat", name: "Reis", logos: [] }),
      zeile("v2", { kategorie: "Vorrat", name: "Nudeln", logos: [] }),
    ],
  });
  const ek = ladeEinkauf(q);
  const t = q.tabellen.ek_vorschlaege;
  const aendern = vi.spyOn(t, "aendern");
  const anlegen = vi.spyOn(t, "anlegen");
  const loeschen = vi.spyOn(t, "loeschen");
  await ek.vorschlag.umbenennen("v1", "Basmati");
  expect(aendern).toHaveBeenCalledTimes(1);
  expect(aendern).toHaveBeenCalledWith("v1", { name: "Basmati" });
  expect(anlegen).not.toHaveBeenCalled();
  expect(loeschen).not.toHaveBeenCalled();
});

test("cfgSpeichern: Umbenennen eines Vorschlags wird eine Änderung, kein Löschen und Anlegen", async () => {
  const q = probeQuelle({
    ek_vorschlaege: [
      zeile("v1", { kategorie: "Vorrat", name: "Reis", logos: ["bio"] }),
      zeile("v2", { kategorie: "Vorrat", name: "Nudeln", logos: [] }),
    ],
  });
  const ek = ladeEinkauf(q);
  const s = /** @type {any} */ (await ersterStand(ek));
  const t = q.tabellen.ek_vorschlaege;
  const aendern = vi.spyOn(t, "aendern");
  const anlegen = vi.spyOn(t, "anlegen");
  const loeschen = vi.spyOn(t, "loeschen");
  await ek.cfgSpeichern({
    ...s.cfg,
    merk: { Vorrat: ["Basmati", "Nudeln"] },
    merkLb: { Vorrat: { basmati: ["bio"] } },
  });
  expect(aendern).toHaveBeenCalledTimes(1);
  expect(aendern).toHaveBeenCalledWith("v1", { name: "Basmati" });
  expect(anlegen).not.toHaveBeenCalled();
  expect(loeschen).not.toHaveBeenCalled();
});

test("cfgSpeichern: neue Zuordnung, festes Wort, entferntes Wort, Vorrat und Einheiten", async () => {
  const q = probeQuelle({
    ek_zuordnungen: [
      zeile("z1", {
        kategorie: "Vorrat",
        wort: "dose",
        fest: false,
        logos: [],
      }),
      zeile("z2", {
        kategorie: "Vorrat",
        wort: "mehl",
        fest: false,
        logos: [],
      }),
    ],
    ek_vorrat: [zeile("r1", { wort: "Salz" })],
  });
  const ek = ladeEinkauf(q);
  const s = /** @type {any} */ (await ersterStand(ek));
  await ek.cfgSpeichern({
    ...s.cfg,
    kategorien: { Vorrat: ["dose!"], Kühlregal: ["milch"] },
    zuoLb: { Kühlregal: { milch: ["bio"] } },
    vorrat: ["Salz", "Pfeffer"],
    einheiten: ["Dose"],
  });
  const n = /** @type {any} */ (await ersterStand(ek));
  expect(n.cfg.kategorien).toEqual({ Vorrat: ["dose!"], Kühlregal: ["milch"] });
  expect(n.cfg.zuoLb).toEqual({ Kühlregal: { milch: ["bio"] } });
  expect(n.cfg.vorrat).toEqual(["Salz", "Pfeffer"]);
  expect(n.cfg.einheiten).toEqual(["Dose"]);
  const dose = (await q.tabellen.ek_zuordnungen.liste()).find(
    (/** @type {any} */ z) => z.wort === "dose",
  );
  expect(dose.id).toBe("z1");
});

test("cfgSpeichern zweimal kurz nacheinander legt nichts doppelt an", async () => {
  const q = probeQuelle();
  const ek = ladeEinkauf(q);
  const s = /** @type {any} */ (await ersterStand(ek));
  await Promise.all([
    ek.cfgSpeichern({ ...s.cfg, vorrat: ["Salz"] }),
    ek.cfgSpeichern({ ...s.cfg, vorrat: ["Salz", "Pfeffer"] }),
  ]);
  const woerter = (await q.tabellen.ek_vorrat.liste()).map(
    (/** @type {any} */ z) => z.wort,
  );
  expect(woerter.sort()).toEqual(["Pfeffer", "Salz"]);
});

test("alsItem und alsFelder übersetzen zwischen Zeile und Oberfläche", () => {
  const z = zeile("i1", {
    liste: "L",
    name: "Brot",
    menge: "1",
    kategorie: "Vorrat",
    logos: ["bio"],
    abgehakt: true,
    reihenfolge: 5,
    rezept_id: null,
    rezept_name: null,
    personen: null,
    faellig: "2026-02-03",
  });
  const it = alsItem(z);
  expect(it).toMatchObject({
    id: "i1",
    list: "L",
    name: "Brot",
    qty: "1",
    section: "Vorrat",
    checked: true,
    order: 5,
  });
  expect(it.due).toBe("2026-02-03");
  expect(it.labels).toEqual(["bio"]);
  expect(it.rezept).toBeUndefined();
  expect(
    alsFelder({
      checked: false,
      section: "Kühlregal",
      order: 7,
      labels: [],
      due: "",
    }),
  ).toEqual({
    abgehakt: false,
    kategorie: "Kühlregal",
    reihenfolge: 7,
    logos: [],
    faellig: null,
  });
});

test("Auftrag offline wird nicht ausgeführt", async () => {
  vi.stubGlobal("navigator", { onLine: false });
  const sb = { from: vi.fn() };
  const tun = vi.fn();
  expect(await auftragAusfuehren(sb, { id: "a1" }, tun)).toBe(false);
  expect(sb.from).not.toHaveBeenCalled();
  expect(tun).not.toHaveBeenCalled();
});

/** Client, dessen bedingtes Löschen `geloescht` Zeilen liefert. */
function loeschClient(/** @type {any[]} */ geloescht) {
  /** @type {any} */
  const kette = {
    delete: () => kette,
    eq: vi.fn(() => kette),
    select: async () => ({ data: geloescht, error: null }),
  };
  return { from: vi.fn(() => kette), kette };
}

test("Auftrag mit 0 gelöschten Zeilen wird nicht ausgeführt", async () => {
  vi.stubGlobal("navigator", { onLine: true });
  const sb = loeschClient([]);
  const tun = vi.fn();
  expect(await auftragAusfuehren(sb, { id: "a1" }, tun)).toBe(false);
  expect(sb.from).toHaveBeenCalledWith("ek_auftraege");
  expect(tun).not.toHaveBeenCalled();
});

test("Auftrag mit 1 gelöschten Zeile wird ausgeführt", async () => {
  vi.stubGlobal("navigator", { onLine: true });
  const sb = loeschClient([{ id: "a1" }]);
  const tun = vi.fn();
  const a = { id: "a1", rezept_id: "r1", personen: 2, faellig: null };
  expect(await auftragAusfuehren(sb, a, tun)).toBe(true);
  expect(sb.kette.eq).toHaveBeenCalledWith("id", "a1");
  expect(tun).toHaveBeenCalledWith(a);
});

test("ordneLogos: bekannte in fester Reihenfolge, noch unbekannte bleiben erhalten", () => {
  expect(ordneLogos(["laden-x", "angebot", "bio"], ["bio", "angebot"])).toEqual(["bio", "angebot", "laden-x"]);
});

test("cfgSpeichern: doppelte Schlüssel im gewünschten Stand legen nur eine Zeile an", async () => {
  const q = probeQuelle();
  const ek = ladeEinkauf(q);
  const s = /** @type {any} */ (await ersterStand(ek));
  await ek.cfgSpeichern({ ...s.cfg, kategorien: { Vorrat: ["dose", "dose!"] }, vorrat: ["Salz", "Salz"] });
  expect(await q.tabellen.ek_zuordnungen.liste()).toHaveLength(1);
  expect(await q.tabellen.ek_vorrat.liste()).toHaveLength(1);
});

test("cfgSpeichern: neuerer Stand aus dem Abo während des Speicherns wird nicht überschrieben", async () => {
  const q = probeQuelle();
  const ek = ladeEinkauf(q);
  /** @type {any} */
  let stand = null;
  const ende = ek.abo((/** @type {any} */ x) => {
    stand = x;
  });
  const t = q.tabellen.ek_vorrat;
  // Ein anderes Gerät legt „Pfeffer“ an, während dieses Gerät „Salz“ speichert.
  const anlegen = t.anlegen.bind(t);
  t.anlegen = async (/** @type {any} */ w) => {
    const z = await anlegen(w);
    await anlegen({ wort: "Pfeffer" });
    return z;
  };
  await ek.cfgSpeichern({ ...stand.cfg, vorrat: ["Salz"] });
  t.anlegen = anlegen;
  const spion = vi.spyOn(t, "anlegen");
  await ek.cfgSpeichern({ ...stand.cfg, vorrat: ["Salz", "Pfeffer"] });
  ende();
  expect(spion).not.toHaveBeenCalled();
});
