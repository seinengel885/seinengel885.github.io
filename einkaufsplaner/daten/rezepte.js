/* Rezepte mit Zutaten, Fotos, Herzen, Logos, Merkmale und Texte (Regeln, Logo-Definitionen).
   Rezepte erscheinen in der Form, die die Anzeige und die kcal-Rechnung schon kennen (zutaten, beilageHinweis,
   Merkmale als Ja-Felder am Rezept). */

/** @typedef {import("../../shared/js/tabelle.js").Zeile} Zeile */
/** @typedef {import("../../shared/js/tabelle.js").Tabelle} Tabelle */
/** @typedef {{ tabelle: (name: string, opt?: { regeln?: import("../../shared/js/abgleich.js").Regeln }) => Tabelle }} Quelle */
/** @typedef {Record<string, any> & { id: string, slug: string, name: string, zutaten: object[] }} Rezept */
/**
 * @typedef {{ rezepte: Rezept[], bilder: Map<string, { asset: string, quelle: string, fokus?: { x: number, y: number } }>,
 *   lieblinge: Map<string, Set<number>>, herzen: Map<number, string>, logos: Zeile[], logoDefs: string,
 *   merkmale: Zeile[], regeln: string }} RezeptStand
 */

const KOPF = ["slug", "name", "kurz", "art", "gang", "kcal", "minuten", "portionen", "quelle"];
const LISTEN = ["phasen", "tipps", "beilagen", "originale"];
const TABELLEN = [
  "ek_rezepte",
  "ek_zutaten",
  "ek_bilder",
  "ek_herzen",
  "ek_lieblinge",
  "ek_logos",
  "ek_merkmale",
  "ek_einstellungen",
];

/**
 * Rezept in der Form der Anzeige.
 * @param {Zeile} k Kopfzeile aus `ek_rezepte`
 * @param {Zeile[]} zutaten Zeilen aus `ek_zutaten` dieses Rezepts
 * @returns {Rezept}
 */
function alsRezept(k, zutaten) {
  /** @type {Rezept} */
  const r = { id: k.id, slug: k.slug, name: k.name, zutaten: [] };
  for (const f of KOPF) if (k[f] != null) r[f] = k[f];
  for (const f of LISTEN) r[f] = k[f] ?? [];
  if (k.beilage_hinweis) r.beilageHinweis = k.beilage_hinweis;
  for (const m of k.merkmale ?? []) r[m] = true;
  r.zutaten = [...zutaten]
    .sort((a, b) => a.pos - b.pos)
    .map((z) => ({ menge: z.menge ?? "", text: z.text, g: z.g, nw: z.naehrwert_id, optional: z.optional }));
  return r;
}

/**
 * Leitet den ganzen Stand aus den Zeilen ab.
 * @param {Record<string, Zeile[]>} t
 * @returns {RezeptStand}
 */
function ableiten(t) {
  /** @type {Map<string, Zeile[]>} */
  const zutaten = new Map();
  for (const z of t.ek_zutaten) zutaten.set(z.rezept_id, [...(zutaten.get(z.rezept_id) ?? []), z]);
  const lieblinge = new Map();
  for (const l of t.ek_lieblinge) lieblinge.set(l.rezept_id, (lieblinge.get(l.rezept_id) ?? new Set()).add(l.herz));
  const text = (/** @type {string} */ s) => t.ek_einstellungen.find((e) => e.schluessel === s)?.wert ?? "";
  const nachReihe = (/** @type {Zeile[]} */ l) => [...l].sort((a, b) => a.reihenfolge - b.reihenfolge);
  return {
    rezepte: t.ek_rezepte.map((k) => alsRezept(k, zutaten.get(k.id) ?? [])),
    bilder: new Map(
      t.ek_bilder.map((b) => [
        b.rezept_id,
        {
          asset: b.asset,
          quelle: b.quelle ?? "",
          ...(b.fokus_x != null && b.fokus_y != null ? { fokus: { x: b.fokus_x, y: b.fokus_y } } : {}),
        },
      ]),
    ),
    lieblinge,
    herzen: new Map(t.ek_herzen.map((h) => [h.herz, h.person_id])),
    logos: nachReihe(t.ek_logos),
    logoDefs: text("logo_defs"),
    merkmale: nachReihe(t.ek_merkmale),
    regeln: text("regeln"),
  };
}

/**
 * Öffnet die Rezept-Tabellen.
 * @param {Quelle} quelle
 */
export function ladeRezepte(quelle) {
  /** @type {Record<string, Tabelle>} */
  const tab = Object.fromEntries(
    TABELLEN.map((n) => [n, quelle.tabelle(n, { regeln: n.endsWith("herzen") || n.endsWith("lieblinge") ? {} : { harmlos: ["reihenfolge"] } })]),
  );
  /** @type {Record<string, Zeile[]>} */
  const zeilen = {};
  const aktuell = async (/** @type {string} */ n) => zeilen[n] ?? (zeilen[n] = await tab[n].liste());
  /** Merkt eigene Schreibungen sofort (ein zweiter Aufruf vor dem nächsten Stand sähe sonst den alten). */
  const merke = (/** @type {string} */ n, /** @type {Zeile[]} */ l) => {
    zeilen[n] = l;
  };

  return {
    /**
     * Meldet den Stand, sobald jede Tabelle einmal geliefert hat, danach bei jeder Änderung.
     * @param {(s: RezeptStand) => void} cb
     * @returns {() => void}
     */
    abo(cb) {
      /** @type {Record<string, Zeile[]>} */
      const stand = {};
      const enden = TABELLEN.map((n) =>
        tab[n].abo((z) => {
          stand[n] = zeilen[n] = z;
          if (TABELLEN.every((x) => stand[x])) cb(ableiten(stand));
        }),
      );
      return () => enden.forEach((e) => e());
    },
    herz: {
      /**
       * Setzt oder entfernt das Herz `herz` am Rezept.
       * @param {string} rezeptId @param {number} herz @param {boolean} an
       */
      async setzen(rezeptId, herz, an) {
        const l = await aktuell("ek_lieblinge");
        const da = l.filter((x) => x.rezept_id === rezeptId && x.herz === herz);
        if (an && !da.length) {
          const z = await tab.ek_lieblinge.anlegen({ rezept_id: rezeptId, herz });
          merke("ek_lieblinge", [...l, z]);
        }
        if (!an && da.length) {
          merke("ek_lieblinge", l.filter((x) => !da.includes(x)));
          await Promise.all(da.map((x) => tab.ek_lieblinge.loeschen(x.id)));
        }
      },
    },
    /**
     * Ordnet der Person das Herz `herz` zu.
     * @param {number} herz @param {string} personId
     */
    async herzZuteilen(herz, personId) {
      const z = await tab.ek_herzen.anlegen({ herz, person_id: personId });
      merke("ek_herzen", [...(await aktuell("ek_herzen")), z]);
    },
    bild: {
      /**
       * Foto eines Rezepts setzen (eine Zeile je Rezept).
       * @param {string} rezeptId @param {{ asset: string, quelle?: string, fokus?: { x: number, y: number } }} b
       */
      async setzen(rezeptId, b) {
        const w = { asset: b.asset, quelle: b.quelle ?? null, fokus_x: b.fokus?.x ?? null, fokus_y: b.fokus?.y ?? null };
        const l = await aktuell("ek_bilder");
        const da = l.find((x) => x.rezept_id === rezeptId);
        const z = await (da ? tab.ek_bilder.aendern(da.id, w) : tab.ek_bilder.anlegen({ rezept_id: rezeptId, ...w }));
        merke("ek_bilder", [...l.filter((x) => x !== da), z]);
      },
    },
  };
}
