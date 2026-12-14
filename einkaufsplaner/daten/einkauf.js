/* Einkaufsliste auf Zeilen-Tabellen: Einträge, Vorschläge, Zuordnungen, „Immer im Haus“, Mengeneinheiten, Aufträge.
   Die Oberfläche liest die Einstellungen weiter als ein Objekt `cfg`; es wird aus den Zeilen abgeleitet.
   Geschrieben wird nur zeilenweise (Funktionen unten oder `cfgSpeichern`, das nur geänderte Zeilen schreibt). */

import {
  ableiten,
  abgleichen,
  klein,
  ohneAusruf,
  schluesselVorschlag,
  schluesselZuordnung,
} from "./cfg-zeilen.js";
export { ordneLogos } from "./cfg-zeilen.js";
export { alsFelder, alsItem } from "./eintrag-felder.js";

/** @typedef {import("../../shared/js/tabelle.js").Zeile} Zeile */
/** @typedef {import("../../shared/js/tabelle.js").Tabelle} Tabelle */
/** @typedef {import("../../shared/js/abgleich.js").Regeln} Regeln */
/**
 * @typedef {{ merk: Record<string,string[]>, merkLb: Record<string,Record<string,string[]>>,
 *   kategorien: Record<string,string[]>, zuoLb: Record<string,Record<string,string[]>>,
 *   vorrat: string[], einheiten: string[] }} Cfg
 * @typedef {{ eintraege: Zeile[], cfg: Cfg }} EinkaufStand
 * @typedef {{ tabelle: (name: string, opt?: { regeln?: Regeln }) => Tabelle }} Quelle
 */

/** Haken fallen bei Widerspruch auf „offen“; Reihenfolge ist harmlos. */
export const REGELN_EINTRAEGE = {
  sicher: { abgehakt: false },
  harmlos: ["reihenfolge"],
};
const REGELN = { harmlos: ["reihenfolge"] };

/**
 * Öffnet die Tabellen der Einkaufsliste.
 * @param {Quelle} quelle
 */
export function ladeEinkauf(quelle) {
  const tab = {
    ek_eintraege: quelle.tabelle("ek_eintraege", { regeln: REGELN_EINTRAEGE }),
    ek_vorschlaege: quelle.tabelle("ek_vorschlaege", { regeln: REGELN }),
    ek_zuordnungen: quelle.tabelle("ek_zuordnungen", { regeln: REGELN }),
    ek_vorrat: quelle.tabelle("ek_vorrat", { regeln: REGELN }),
    ek_einheiten: quelle.tabelle("ek_einheiten", { regeln: REGELN }),
  };
  /** Zuletzt gelieferte Zeilen je Tabelle (Grundlage für Schreiben nach Schlüssel). */
  /** @type {Record<string, Zeile[]>} */
  const zeilen = {};
  const aktuell = async (/** @type {keyof typeof tab} */ n) =>
    zeilen[n] ?? (zeilen[n] = await tab[n].liste());
  /** Speichern nacheinander: jeder Lauf vergleicht mit dem Stand nach dem vorigen. */
  let reihe = Promise.resolve();

  const einfach = (/** @type {"ek_vorrat"|"ek_einheiten"} */ n) => ({
    anlegen: (/** @type {string} */ wort) => tab[n].anlegen({ wort }),
    loeschen: (/** @type {string} */ id) => tab[n].loeschen(id),
  });

  return {
    /**
     * Meldet den Stand, sobald jede Tabelle einmal geliefert hat, danach bei jeder Änderung.
     * @param {(s: EinkaufStand) => void} cb
     * @returns {() => void}
     */
    abo(cb) {
      const namen = /** @type {(keyof typeof tab)[]} */ (Object.keys(tab));
      /** @type {Record<string, Zeile[]>} */
      const stand = {};
      const enden = namen.map((n) =>
        tab[n].abo((z) => {
          stand[n] = zeilen[n] = z;
          if (namen.every((x) => stand[x]))
            cb({ eintraege: stand.ek_eintraege, cfg: ableiten(stand) });
        }),
      );
      return () => enden.forEach((e) => e());
    },
    eintrag: {
      anlegen: (/** @type {object} */ w) => tab.ek_eintraege.anlegen(w),
      aendern: (/** @type {string} */ id, /** @type {object} */ w) =>
        tab.ek_eintraege.aendern(id, w),
      loeschen: (/** @type {string} */ id) => tab.ek_eintraege.loeschen(id),
    },
    vorschlag: {
      anlegen: (
        /** @type {string} */ kategorie,
        /** @type {string} */ name,
        /** @type {string[]} */ logos = [],
      ) => tab.ek_vorschlaege.anlegen({ kategorie, name, logos }),
      umbenennen: (/** @type {string} */ id, /** @type {string} */ name) =>
        tab.ek_vorschlaege.aendern(id, { name }),
      logosSetzen: (/** @type {string} */ id, /** @type {string[]} */ logos) =>
        tab.ek_vorschlaege.aendern(id, { logos }),
      loeschen: (/** @type {string} */ id) => tab.ek_vorschlaege.loeschen(id),
    },
    zuordnung: {
      /**
       * Legt die Zuordnung `wort` (ohne „!“) in `kategorie` an oder ändert sie.
       * @param {string} kategorie @param {string} wort @param {{ fest: boolean, logos: string[] }} w
       */
      async setzen(kategorie, wort, { fest, logos }) {
        const w = ohneAusruf(wort);
        const z = (await aktuell("ek_zuordnungen")).find(
          (x) => x.kategorie === kategorie && ohneAusruf(x.wort) === w,
        );
        return z
          ? tab.ek_zuordnungen.aendern(z.id, { wort: w, fest, logos })
          : tab.ek_zuordnungen.anlegen({ kategorie, wort: w, fest, logos });
      },
      loeschen: (/** @type {string} */ id) => tab.ek_zuordnungen.loeschen(id),
    },
    vorrat: einfach("ek_vorrat"),
    einheit: einfach("ek_einheiten"),
    /**
     * Schreibt nur die Zeilen, in denen `neu` vom abgeleiteten Stand abweicht.
     * @param {Cfg} neu
     */
    cfgSpeichern(neu) {
      const lauf = reihe.then(() => speichern(neu));
      reihe = lauf.catch(() => {});
      return lauf;
    },
  };

  /** @param {Cfg} neu */
  async function speichern(neu) {
    const vorschlaege = Object.entries(neu.merk ?? {}).flatMap(
      ([kategorie, namen]) =>
        namen.map((name) => ({
          kategorie,
          name,
          logos: neu.merkLb?.[kategorie]?.[klein(name)] ?? [],
        })),
    );
    const zuordnungen = Object.entries(neu.kategorien ?? {}).flatMap(
      ([kategorie, woerter]) =>
        woerter.map((x) => {
          const wort = ohneAusruf(x);
          return {
            kategorie,
            wort,
            fest: x.endsWith("!"),
            logos: neu.zuoLb?.[kategorie]?.[wort] ?? [],
          };
        }),
    );
    const woerter = (/** @type {string[]} */ l) =>
      (l ?? []).map((wort) => ({ wort }));
    const nachWort = (/** @type {any} */ z) => z.wort;
    /** @type {[keyof typeof tab, any[], (z: any) => string, string[]][]} */
    const teile = [
      ["ek_vorschlaege", vorschlaege, schluesselVorschlag, ["name", "logos"]],
      [
        "ek_zuordnungen",
        zuordnungen,
        schluesselZuordnung,
        ["wort", "fest", "logos"],
      ],
      ["ek_vorrat", woerter(neu.vorrat), nachWort, ["wort"]],
      ["ek_einheiten", woerter(neu.einheiten), nachWort, ["wort"]],
    ];
    await Promise.all(
      teile.map(async ([n, soll, schluessel, felder]) => {
        const vorher = await aktuell(n);
        const danach = await abgleichen(tab[n], vorher, soll, schluessel, felder);
        // Kam inzwischen ein Stand aus dem Abo (enthält auch die eigenen Änderungen), gilt der.
        if (zeilen[n] === vorher) zeilen[n] = danach;
      }),
    );
  }
}

/**
 * Führt einen Auftrag aus, wenn dieses Gerät ihn per bedingtem Löschen beansprucht hat (nur mit Netz, nur bei 1 Treffer).
 * @param {any} sb Supabase-Client
 * @param {{ id: string, [feld: string]: any }} auftrag
 * @param {(a: any) => Promise<unknown> | unknown} ausfuehren
 * @returns {Promise<boolean>} ausgeführt?
 */
export async function auftragAusfuehren(sb, auftrag, ausfuehren) {
  if (navigator.onLine === false) return false;
  const { data, error } = await sb
    .from("ek_auftraege")
    .delete()
    .eq("id", auftrag.id)
    .select("id");
  if (error) throw error;
  if (data?.length !== 1) return false;
  await ausfuehren(auftrag);
  return true;
}
