/** Schlüssel, unter dem supabase-js die Sitzung in localStorage ablegt. */
export const SITZUNG_SCHLUESSEL = "haus-auth";

/** @type {any} */
let instanz = null;

/**
 * Gemeinsamer Supabase-Client (Singleton). Die UMD-Datei wird klassisch vor dem Modul geladen.
 * @returns {any}
 */
export function client() {
  if (!instanz) {
    const cfg = window.BACKEND_CONFIG;
    instanz = globalThis.supabase.createClient(cfg.url, cfg.key, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: SITZUNG_SCHLUESSEL,
      },
    });
  }
  return instanz;
}
