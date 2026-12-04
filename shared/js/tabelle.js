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

/**
 * Tabelle `public.<name>` in Supabase.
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
      const laden = () =>
        liste().then(
          (z) => aktiv && cb(z),
          () => {},
        );
      const kanal = sb
        .channel(`tabelle-${name}-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: name }, laden)
        .subscribe();
      const sichtbar = () => {
        if (document.visibilityState === "visible") laden();
      };
      document.addEventListener("visibilitychange", sichtbar);
      laden();
      return () => {
        aktiv = false;
        document.removeEventListener("visibilitychange", sichtbar);
        sb.removeChannel(kanal);
      };
    },
    async anlegen(w) {
      const { data, error } = await von().insert(w).select().single();
      if (error) throw error;
      return data;
    },
    async aendern(id, w) {
      const { data, error } = await von().update(w).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    async loeschen(id) {
      const { error } = await von().delete().eq("id", id);
      if (error) throw error;
    },
  };
}
