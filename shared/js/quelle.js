import { abmelden, anmelden } from "./anmeldung.js";
import { demoTabelle } from "./demo-tabelle.js";
import { oeffneLokal } from "./lokal.js";
import { client } from "./supabase.js";
import { beiNetz, WARTESCHLANGE_GEAENDERT, wartend } from "./sync.js";
import { tabelle, uebertragen } from "./tabelle.js";

/** @typedef {import("./tabelle.js").Tabelle} Tabelle */
/** @typedef {import("./tabelle.js").Zeile} Zeile */
/** @typedef {import("./abgleich.js").Regeln} Regeln */
/** @typedef {import('../types/db.js').TablesInsert<'kern_mitteilungen'>} Mitteilung */

/** @typedef {{ online: boolean, wartend: number }} Netzstand */
/** @typedef {{ wartend: () => Promise<number>, abo: (cb: (s: Netzstand) => void) => () => void }} Status */

const DEMO_PERSON = { id: "demo", email: "probe@example.invalid", name: "Probe-Person" };

/**
 * Netzstand und Zahl der wartenden Änderungen; `abo` meldet sofort und bei jeder Änderung davon.
 * @param {() => Promise<number>} zaehle
 * @returns {Status}
 */
function statusVon(zaehle) {
  return {
    wartend: zaehle,
    abo(cb) {
      let aktiv = true;
      const melde = async () => {
        const n = await zaehle().catch(() => 0);
        if (aktiv) cb({ online: navigator.onLine, wartend: n });
      };
      const ereignisse = ["online", "offline", WARTESCHLANGE_GEAENDERT];
      for (const e of ereignisse) globalThis.addEventListener(e, melde);
      void melde();
      return () => {
        aktiv = false;
        for (const e of ereignisse) globalThis.removeEventListener(e, melde);
      };
    },
  };
}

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
 *   abmelden: () => Promise<void>,
 *   status: Status,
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
      abmelden: async () => {},
      status: statusVon(async () => 0),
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
    // Abmelden leert auch den lokalen Speicher: Zeilen und offene Änderungen gehören zur abgemeldeten Person.
    async abmelden() {
      await (await lokal).leeren();
      await abmelden();
    },
    status: statusVon(async () => wartend(await lokal)),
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
