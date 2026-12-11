import { anmelden } from "./anmeldung.js";
import { demoTabelle } from "./demo-tabelle.js";
import { oeffneLokal } from "./lokal.js";
import { client } from "./supabase.js";
import { beiNetz } from "./sync.js";
import { tabelle, uebertragen } from "./tabelle.js";

/** @typedef {import("./tabelle.js").Tabelle} Tabelle */
/** @typedef {import("./tabelle.js").Zeile} Zeile */
/** @typedef {import("./abgleich.js").Regeln} Regeln */
/** @typedef {import('../types/db.js').TablesInsert<'kern_mitteilungen'>} Mitteilung */

const DEMO_PERSON = { id: "demo", email: "probe@example.invalid", name: "Probe-Person" };

/**
 * Öffnet die Datenquelle: Demo (Speicher) oder Supabase.
 * Demo, wenn `DEMO === true` oder `?demo` in der Adresse.
 * Supabase: ein lokaler Speicher `haus-<praefix>` für alle Tabellen; abgeglichen wird nach der Anmeldung,
 * wenn das Netz zurückkommt und wenn die Seite sichtbar wird.
 * @param {Record<string, Zeile[]>} demoDaten Startdaten je Tabelle (nur Demo)
 * @param {{ praefix?: string }} [opt] `praefix`: Präfix der App, benennt den lokalen Speicher
 * @returns {{
 *   demo: boolean,
 *   anmelden: () => Promise<{ id: string, email: string, name: string }>,
 *   tabelle: (name: string, opt?: { regeln?: Regeln, sortierung?: string }) => Tabelle,
 *   mitteilen: (m: Mitteilung) => Promise<void>,
 *   aboSpeichern: (abo: import("./push.js").PushAbo) => Promise<void>
 * }}
 */
export function oeffneQuelle(demoDaten, opt = {}) {
  const demo = globalThis.DEMO === true || /(^|[?&])demo(=|&|$)/.test(globalThis.location?.search ?? "");
  if (demo) {
    /** @type {Map<string, Tabelle>} */
    const tabellen = new Map();
    return {
      demo,
      anmelden: async () => DEMO_PERSON,
      tabelle(name) {
        const vorhanden = tabellen.get(name);
        if (vorhanden) return vorhanden;
        const neu = demoTabelle(name, demoDaten[name] ?? []);
        tabellen.set(name, neu);
        return neu;
      },
      mitteilen: async () => {},
      aboSpeichern: async () => {},
    };
  }
  const lokal = oeffneLokal(opt.praefix ?? "app");
  lokal.catch((fehler) => console.error("Lokaler Speicher nicht verfügbar:", fehler));
  let abgleichLaeuft = false;
  return {
    demo,
    async anmelden() {
      const person = await anmelden();
      // Erst nach der Anmeldung: ohne Sitzung würde der Server jede Änderung endgültig ablehnen.
      if (!abgleichLaeuft) beiNetz(() => void lokal.then(uebertragen, () => {}));
      abgleichLaeuft = true;
      return person;
    },
    tabelle: (name, o = {}) => tabelle(name, { ...o, lokal }),
    // Mitteilungen nur online: sie planen einen Versand und brauchen keine Warteschlange.
    async mitteilen(m) {
      const { error } = await client().from("kern_mitteilungen").insert(m);
      if (error) throw error;
    },
    async aboSpeichern(abo) {
      const { error } = await client().from("kern_push_abos").upsert(abo, { onConflict: "endpoint" });
      if (error) throw error;
    },
  };
}
