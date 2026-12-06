import { anmelden } from "./anmeldung.js";
import { demoTabelle } from "./demo-tabelle.js";
import { client } from "./supabase.js";
import { tabelle } from "./tabelle.js";

/** @typedef {import("./tabelle.js").Tabelle} Tabelle */
/** @typedef {import("./tabelle.js").Zeile} Zeile */
/** @typedef {{ titel: string, text: string, ziel_url: string, faellig_um: string }} Mitteilung */

const DEMO_PERSON = { id: "demo", email: "probe@example.invalid", name: "Probe-Person" };

/**
 * Öffnet die Datenquelle: Demo (Speicher) oder Supabase.
 * Demo, wenn `DEMO === true` oder `?demo` in der Adresse.
 * @param {Record<string, Zeile[]>} demoDaten Startdaten je Tabelle (nur Demo)
 * @returns {{
 *   demo: boolean,
 *   anmelden: () => Promise<{ id: string, email: string, name: string }>,
 *   tabelle: (name: string) => Tabelle,
 *   mitteilen: (m: Mitteilung) => Promise<void>,
 *   aboSpeichern: (abo: import("./push.js").PushAbo) => Promise<void>
 * }}
 */
export function oeffneQuelle(demoDaten) {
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
  return {
    demo,
    anmelden,
    tabelle: (name) => tabelle(name),
    async mitteilen(m) {
      await tabelle("kern_mitteilungen").anlegen(m);
    },
    async aboSpeichern(abo) {
      const { error } = await client().from("kern_push_abos").upsert(abo, { onConflict: "endpoint" });
      if (error) throw error;
    },
  };
}
