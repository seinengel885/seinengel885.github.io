import { client } from "./supabase.js";
import { abgleichen, istNetzfehler, meldeWarteschlange, sortiere, ueberlagern } from "./sync.js";
import { toast } from "./toast.js";

/**
 * @typedef {{ id: string, erstellt_am: string, [feld: string]: any }} Zeile
 * @typedef {{
 *   liste(): Promise<Zeile[]>,
 *   abo(cb: (z: Zeile[]) => void): () => void,
 *   anlegen(w: object): Promise<Zeile>,
 *   aendern(id: string, w: object): Promise<Zeile>,
 *   loeschen(id: string): Promise<void>
 * }} Tabelle
 * @typedef {import("./lokal.js").Lokal} Lokal
 * @typedef {import("./abgleich.js").Regeln} Regeln
 * @typedef {import("./abgleich.js").Auftrag} Auftrag
 */

// Laufende Abos je Tabellenname: Schreibzugriffe zeigen sofort den lokalen Stand, der Abgleich lädt danach neu.
/** @type {Map<string, Set<{ laden: () => unknown, lokalZeigen: () => unknown }>>} */
const laufendeAbos = new Map();
const abosVon = (/** @type {string} */ name) => laufendeAbos.get(name) ?? [];

/** Je lokalem Speicher: Regeln aller Tabellen und der laufende Abgleich. */
/** @type {WeakMap<Lokal, { regeln: Map<string, Regeln>, lauf: Promise<void> | null, nochmal: boolean }>} */
const abgleiche = new WeakMap();
const stand = (/** @type {Lokal} */ l) => {
  const s = abgleiche.get(l) ?? { regeln: new Map(), lauf: null, nochmal: false };
  abgleiche.set(l, s);
  return s;
};

/**
 * Überträgt die Warteschlange im Hintergrund (nie zwei Läufe zugleich; ein Aufruf währenddessen löst einen weiteren aus).
 * Danach laden die Abos aller Tabellen dieses Speichers neu; verworfene Änderungen melden einen Hinweis.
 * @param {Lokal} lokal
 * @returns {Promise<void>}
 */
export function uebertragen(lokal) {
  const s = stand(lokal);
  if (s.lauf) {
    s.nochmal = true;
    return s.lauf;
  }
  s.lauf = (async () => {
    do {
      s.nochmal = false;
      const { uebertragen: n, verworfen } = await abgleichen(client(), lokal, s.regeln);
      meldeWarteschlange();
      if (verworfen) toast("Änderung konnte nicht gespeichert werden");
      if (n + verworfen) for (const name of s.regeln.keys()) for (const abo of abosVon(name)) abo.laden();
    } while (s.nochmal);
  })()
    .catch((fehler) => console.error("Abgleich fehlgeschlagen:", fehler))
    .finally(() => {
      s.lauf = null;
    });
  return s.lauf;
}

/**
 * Tabelle `public.<name>` in Supabase, lokal zuerst: Schreibzugriffe landen sofort im lokalen Speicher
 * und in der Warteschlange, die Übertragung läuft im Hintergrund.
 * @param {string} name
 * @param {{ sortierung?: string, regeln?: Regeln, lokal: Lokal | Promise<Lokal> }} opt
 * @returns {Tabelle}
 */
export function tabelle(name, opt) {
  const sortierung = opt.sortierung ?? "erstellt_am";
  const sb = client();
  const lok = Promise.resolve(opt.lokal).then((l) => {
    stand(l).regeln.set(name, opt.regeln ?? {});
    return l;
  });
  const jetzt = () => new Date().toISOString();

  /** @returns {Promise<Zeile[]>} */
  const lokalSortiert = async () => sortiere(/** @type {any[]} */ (await (await lok).zeilen(name)), sortierung);

  /**
   * Serverstand mit offenen Aufträgen darüber; wird lokal gemerkt, solange `gueltig()`.
   * @param {() => boolean} [gueltig]
   * @returns {Promise<Zeile[] | null>} `null`, wenn inzwischen überholt
   */
  async function vomServer(gueltig = () => true) {
    const l = await lok;
    const { data, error } = await sb.from(name).select("*").order(sortierung);
    if (error) throw error;
    const offen = await l.warteschlange(name);
    const zeilen = offen.length ? sortiere(ueberlagern(data ?? [], offen), sortierung) : (data ?? []);
    if (!gueltig()) return null;
    await l.setzeZeilen(name, zeilen);
    return zeilen;
  }

  /**
   * Schreibt lokal, reiht den Auftrag ein, zeigt den neuen Stand und stößt die Übertragung an.
   * @param {Auftrag} auftrag
   * @param {any} [zeile] neuer lokaler Stand (nicht bei loeschen)
   */
  async function merken(auftrag, zeile) {
    const l = await lok;
    if (auftrag.art === "loeschen") await l.entferneZeile(name, auftrag.id);
    else if (zeile) await l.setzeZeile(name, zeile);
    await l.einreihen(name, auftrag);
    meldeWarteschlange();
    for (const abo of abosVon(name)) abo.lokalZeigen();
    void uebertragen(l);
  }

  /** @returns {Promise<any>} lokale Zeile vor der Änderung (Basis), `null` wenn unbekannt */
  const vorher = async (/** @type {string} */ id) => (await (await lok).zeilen(name)).find((z) => z.id === id) ?? null;

  return {
    async liste() {
      try {
        return /** @type {Zeile[]} */ (await vomServer());
      } catch (fehler) {
        if (istNetzfehler(fehler)) return lokalSortiert();
        throw fehler;
      }
    },
    abo(cb) {
      let aktiv = true;
      let kaputt = false;
      let lauf = 0;
      // Nur das jüngste Ergebnis (lokal oder Server) wird geliefert; überlappende Ladevorgänge enden in beliebiger Reihenfolge.
      const lokalZeigen = () => {
        const nr = ++lauf;
        return lokalSortiert().then((z) => {
          if (aktiv && nr === lauf) cb(z);
        }, console.error);
      };
      const laden = () => {
        const nr = ++lauf;
        return vomServer(() => nr === lauf).then(
          (z) => {
            if (aktiv && z) cb(z);
          },
          (fehler) => {
            if (aktiv && !istNetzfehler(fehler))
              console.error(`Tabelle „${name}“ konnte nicht geladen werden:`, fehler);
          },
        );
      };
      const verbinden = () => {
        kaputt = false;
        return sb
          .channel(`tabelle-${name}-${Math.random().toString(36).slice(2)}`)
          .on("postgres_changes", { event: "*", schema: "public", table: name }, laden)
          .subscribe((/** @type {string} */ status, /** @type {any} */ fehler) => {
            if (status !== "CHANNEL_ERROR" && status !== "TIMED_OUT") return;
            kaputt = true;
            console.error(
              `Echtzeit für Tabelle „${name}“ fehlgeschlagen (${status}); neuer Versuch beim nächsten Sichtbarwerden.`,
              fehler ?? "",
            );
          });
      };
      let kanal = verbinden();
      const eintrag = { laden, lokalZeigen };
      if (!laufendeAbos.has(name)) laufendeAbos.set(name, new Set());
      laufendeAbos.get(name)?.add(eintrag);
      const sichtbar = () => {
        if (document.visibilityState !== "visible") return;
        if (kaputt) {
          sb.removeChannel(kanal);
          kanal = verbinden();
        }
        laden();
      };
      document.addEventListener("visibilitychange", sichtbar);
      lokalZeigen().then(() => {
        if (aktiv) laden();
      });
      return () => {
        aktiv = false;
        laufendeAbos.get(name)?.delete(eintrag);
        document.removeEventListener("visibilitychange", sichtbar);
        sb.removeChannel(kanal);
      };
    },
    async anlegen(w) {
      const zeit = jetzt();
      /** @type {Zeile} */
      const zeile = { id: crypto.randomUUID(), erstellt_am: zeit, ...w };
      await merken({ art: "anlegen", id: zeile.id, werte: zeile, basis: null, zeit }, zeile);
      return zeile;
    },
    async aendern(id, w) {
      const basis = await vorher(id);
      const zeile = { ...basis, ...w, id };
      await merken({ art: "aendern", id, werte: w, basis, zeit: jetzt() }, basis && zeile);
      return zeile;
    },
    async loeschen(id) {
      await merken({ art: "loeschen", id, basis: await vorher(id), zeit: jetzt() });
    },
  };
}
