import { client } from "./supabase.js";

/**
 * @typedef {{ id: string, erstellt_am: string, [feld: string]: any }} Zeile
 * @typedef {{
 *   liste(): Promise<Zeile[]>,
 *   abo(cb: (z: Zeile[]) => void): () => void,
 *   anlegen(w: object): Promise<Zeile>,
 *   aendern(id: string, w: object): Promise<Zeile>,
 *   loeschen(id: string): Promise<void>
 * }} Tabelle
 */

// Laufende Abos je Tabellenname: Eigene Schreibzugriffe laden sie neu, auch wenn Echtzeit fehlt oder hängt.
/** @type {Map<string, Set<() => unknown>>} */
const laufendeAbos = new Map();

/** @param {string} name */
const neuLaden = (name) => {
  for (const laden of laufendeAbos.get(name) ?? []) laden();
};

/**
 * Tabelle `public.<name>` in Supabase. Nach anlegen/aendern/loeschen laden alle laufenden Abos dieser Tabelle neu.
 * @param {string} name
 * @param {{ sortierung?: string }} [opt]
 * @returns {Tabelle}
 */
export function tabelle(name, opt = {}) {
  const sortierung = opt.sortierung ?? "erstellt_am";
  const sb = client();
  const von = () => sb.from(name);

  /** @returns {Promise<Zeile[]>} */
  async function liste() {
    const { data, error } = await von().select("*").order(sortierung);
    if (error) throw error;
    return data ?? [];
  }

  return {
    liste,
    abo(cb) {
      let aktiv = true;
      let kaputt = false;
      let lauf = 0;
      // Nur das Ergebnis des jüngsten Ladens wird geliefert (überlappende Aufrufe erfüllen sich nicht in Reihenfolge).
      const laden = () => {
        const nr = ++lauf;
        return liste().then(
          (z) => {
            if (aktiv && nr === lauf) cb(z);
          },
          (fehler) => {
            if (aktiv) console.error(`Tabelle „${name}“ konnte nicht geladen werden:`, fehler);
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
      if (!laufendeAbos.has(name)) laufendeAbos.set(name, new Set());
      laufendeAbos.get(name)?.add(laden);
      const sichtbar = () => {
        if (document.visibilityState !== "visible") return;
        if (kaputt) {
          sb.removeChannel(kanal);
          kanal = verbinden();
        }
        laden();
      };
      document.addEventListener("visibilitychange", sichtbar);
      laden();
      return () => {
        aktiv = false;
        laufendeAbos.get(name)?.delete(laden);
        document.removeEventListener("visibilitychange", sichtbar);
        sb.removeChannel(kanal);
      };
    },
    async anlegen(w) {
      const { data, error } = await von().insert(w).select().single();
      if (error) throw error;
      neuLaden(name);
      return data;
    },
    async aendern(id, w) {
      const { data, error } = await von().update(w).eq("id", id).select().single();
      if (error) throw error;
      neuLaden(name);
      return data;
    },
    async loeschen(id) {
      const { error } = await von().delete().eq("id", id);
      if (error) throw error;
      neuLaden(name);
    },
  };
}
