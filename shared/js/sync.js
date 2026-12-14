import { loeschenGegen, verdichten, zusammenfuehren } from "./abgleich.js";

/**
 * Abgleich der lokalen Warteschlange mit Supabase und kleine Hilfen dazu.
 * @typedef {import("./abgleich.js").Regeln} Regeln
 * @typedef {import("./abgleich.js").Auftrag} Auftrag
 * @typedef {import("./lokal.js").Lokal} Lokal
 * @typedef {import("./lokal.js").Eintrag} Eintrag
 * @typedef {{ id: string, [feld: string]: any }} Zeile
 */

/**
 * Netzfehler: der Auftrag bleibt in der Warteschlange. supabase-js meldet Netzfehler als Fehler ohne Code;
 * abgelaufene Anmeldung (PGRST30x) gilt ebenfalls nicht als endgültig.
 * @param {any} fehler
 * @returns {boolean}
 */
export function istNetzfehler(fehler) {
  return (
    globalThis.navigator?.onLine === false ||
    fehler instanceof TypeError ||
    !fehler?.code ||
    String(fehler.code).startsWith("PGRST30")
  );
}

/** Fehlertext einer abgebrochenen Verbindung (Chrome, Firefox, Safari). */
const VERBINDUNG = /fetch|network|load failed/i;

/** Höchstzahl erfolgloser Versuche bei vorhandenem Netz und Fehler ohne Code (z. B. Gateway-Fehler). */
const MAX_VERSUCHE = 5;

/** Erfolglose Versuche je Zeile („tabelle id“) in dieser Sitzung. */
const fehlversuche = new Map();

/**
 * Bleibt ein Auftrag trotz Netz hängen? Dann blockiert er die übrigen nicht; ohne Hinweis auf eine
 * abgebrochene Verbindung fällt er nach `MAX_VERSUCHE` weg.
 * @param {any} fehler
 * @param {string} schluessel
 * @returns {"warten" | "spaeter" | "verwerfen"}
 */
function nachFehler(fehler, schluessel) {
  if (!istNetzfehler(fehler)) return "verwerfen";
  if (globalThis.navigator?.onLine === false || String(fehler?.code ?? "").startsWith("PGRST30")) return "warten";
  if (fehler instanceof TypeError || VERBINDUNG.test(String(fehler?.message ?? ""))) return "spaeter";
  const n = (fehlversuche.get(schluessel) ?? 0) + 1;
  fehlversuche.set(schluessel, n);
  return n >= MAX_VERSUCHE ? "verwerfen" : "spaeter";
}

/** Daten einer Supabase-Antwort; deren Fehler wird geworfen. */
const daten = (/** @type {{ data?: any, error?: any }} */ antwort) => {
  if (antwort.error) throw antwort.error;
  return antwort.data;
};

/**
 * Aktueller Serverstand einer Zeile, `null` = gelöscht.
 * @param {any} sb
 * @param {string} name
 * @param {string} id
 * @returns {Promise<any>}
 */
const holen = async (sb, name, id) => daten(await sb.from(name).select("*").eq("id", id).maybeSingle()) ?? null;

/**
 * Zwischenstände (`alt` aus dem Verlauf) seit dem Basisstand, älteste zuerst.
 * @param {any} sb
 * @param {string} name
 * @param {Auftrag} a
 * @param {any} basis
 */
async function zwischen(sb, name, a, basis) {
  if (!a.basis || !basis.geaendert_am) return [];
  const liste = daten(
    await sb
      .from("kern_verlauf")
      .select("alt")
      .eq("tabelle", name)
      .eq("zeilen_id", a.id)
      .gt("erstellt_am", basis.geaendert_am)
      .order("erstellt_am"),
  );
  return (liste ?? []).map((/** @type {{ alt: any }} */ v) => v.alt);
}

/**
 * Bedingtes Schreiben gegen die Versionsmarke; `true`, wenn eine Zeile getroffen wurde.
 * @param {any} anfrage update/delete-Anfrage, schon auf die id eingeschränkt
 * @param {string} marke `geaendert_am` des Serverstands
 */
const getroffen = async (anfrage, marke) =>
  (daten(await anfrage.eq("geaendert_am", marke).select("id")) ?? []).length > 0;

/**
 * Überträgt einen verdichteten Auftrag. `false`: Die Zeile änderte sich zweimal während des Schreibens, Auftrag bleibt.
 * @param {any} sb
 * @param {string} name
 * @param {Auftrag} a
 * @param {Regeln} regeln
 * @returns {Promise<boolean>}
 */
async function schritt(sb, name, a, regeln) {
  if (a.art === "anlegen") {
    daten(await sb.from(name).upsert({ ...a.werte, id: a.id }));
    return true;
  }
  for (let versuch = 0; versuch < 2; versuch++) {
    const server = await holen(sb, name, a.id);
    const basis = a.basis ?? server;
    if (!basis) return true;
    if (a.art === "loeschen") {
      if (!server || loeschenGegen(basis, server, regeln).aktion !== "loeschen") return true;
      if (await getroffen(sb.from(name).delete().eq("id", a.id), server.geaendert_am)) return true;
      continue;
    }
    const z = await zwischen(sb, name, a, basis);
    const r = zusammenfuehren(basis, a.werte ?? {}, server, z, a.zeit, regeln);
    if (r.aktion === "nichts") return true;
    if (r.aktion === "anlegen" || !server) {
      daten(await sb.from(name).upsert({ ...r.werte, id: a.id }));
      return true;
    }
    if (await getroffen(sb.from(name).update(r.werte).eq("id", a.id), server.geaendert_am)) return true;
  }
  return false;
}

/**
 * Überträgt die Warteschlange: je Zeile verdichtet, in Reihenfolge der ersten Änderung.
 * Aufträge von Tabellen ohne Eintrag in `tabellen` bleiben liegen.
 * Ohne Netz bricht der Lauf ab (Rest bleibt); Fehler ohne Code bei Netz überspringen den Auftrag (siehe `nachFehler`);
 * andere Fehler verwerfen ihn.
 * @param {any} sb Supabase-Client
 * @param {Lokal} lokal
 * @param {Map<string, Regeln>} tabellen Konfliktregeln je Tabelle
 * @returns {Promise<{ uebertragen: number, verworfen: number }>}
 */
export async function abgleichen(sb, lokal, tabellen) {
  const ergebnis = { uebertragen: 0, verworfen: 0 };
  /** @type {Map<string, Eintrag[]>} */
  const gruppen = new Map();
  for (const e of await lokal.warteschlange()) {
    const schluessel = JSON.stringify([e.tabelle, e.id]);
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), e]);
  }
  for (const [schluessel, teil] of gruppen) {
    const name = teil[0]?.tabelle ?? "";
    const regeln = tabellen.get(name);
    // Tabelle in dieser Sitzung noch nicht geöffnet: ohne ihre Regeln nicht zusammenführen, Aufträge bleiben.
    if (!regeln) continue;
    const [auftrag] = verdichten(teil);
    if (auftrag) {
      try {
        if (!(await schritt(sb, name, auftrag, regeln))) continue;
        ergebnis.uebertragen++;
      } catch (fehler) {
        const folge = nachFehler(fehler, schluessel);
        if (folge === "warten") return ergebnis;
        if (folge === "spaeter") continue;
        console.error(`Änderung an „${name}“ verworfen:`, fehler);
        ergebnis.verworfen++;
      }
    }
    fehlversuche.delete(schluessel);
    await lokal.erledigt(teil.map((e) => e.nr));
  }
  return ergebnis;
}

/**
 * Zahl der Änderungen, die noch auf Übertragung warten.
 * @param {Lokal} lokal
 * @returns {Promise<number>}
 */
export async function wartend(lokal) {
  return (await lokal.warteschlange()).length;
}

/** Ereignis auf `globalThis`: Die Warteschlange hat sich geändert (Schreibzugriff oder Abgleich). */
export const WARTESCHLANGE_GEAENDERT = "haus-warteschlange";

/** Meldet allen Lauschern (z. B. der Offline-Anzeige), dass sich die Warteschlange geändert hat. */
export const meldeWarteschlange = () => globalThis.dispatchEvent(new Event(WARTESCHLANGE_GEAENDERT));

/**
 * Ruft `cb` sofort, wenn das Netz zurückkommt und wenn die Seite sichtbar wird.
 * @param {() => void} cb
 * @returns {() => void} beendet das Lauschen
 */
export function beiNetz(cb) {
  const sichtbar = () => {
    if (document.visibilityState === "visible") cb();
  };
  globalThis.addEventListener("online", cb);
  document.addEventListener("visibilitychange", sichtbar);
  cb();
  return () => {
    globalThis.removeEventListener("online", cb);
    document.removeEventListener("visibilitychange", sichtbar);
  };
}

/**
 * Legt offene Aufträge (in ihrer Reihenfolge) über Zeilen vom Server.
 * @param {Zeile[]} zeilen
 * @param {Auftrag[]} auftraege
 * @returns {Zeile[]}
 */
export function ueberlagern(zeilen, auftraege) {
  const je = new Map(zeilen.map((z) => [z.id, z]));
  for (const a of auftraege) {
    const alt = je.get(a.id);
    if (a.art === "loeschen") je.delete(a.id);
    else if (a.art === "anlegen") je.set(a.id, { ...alt, ...a.werte, id: a.id });
    else if (alt) je.set(a.id, { ...alt, ...a.werte });
  }
  return [...je.values()];
}

/**
 * Sortiert aufsteigend nach einem Feld; leere Werte zuletzt (wie Postgres).
 * @template {Record<string, any>} T
 * @param {T[]} zeilen
 * @param {string} feld
 * @returns {T[]}
 */
export function sortiere(zeilen, feld) {
  return [...zeilen].sort((a, b) => {
    const x = a[feld];
    const y = b[feld];
    if (x === y) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return x < y ? -1 : 1;
  });
}
