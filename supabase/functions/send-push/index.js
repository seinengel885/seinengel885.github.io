// Deno-Edge-Function: sendet fällige Mitteilungen per Web Push. Aufruf per Zeitplan mit Header x-cron-token.
import { createClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";
import { verarbeite } from "./logik.js";

const MAX_PRO_LAUF = 100;

const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
setVapidDetails(
  "https://seinengel885.github.io",
  Deno.env.get("VAPID_PUBLIC") ?? "",
  Deno.env.get("VAPID_PRIVATE") ?? "",
);

/** Wirft bei Datenbankfehler, sonst liefert die Daten. */
function ok({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

const deps = {
  // Beansprucht atomar (setzt gesendet_um): überlappende Läufe senden nichts doppelt.
  holeFaellige: async () => ok(await db.rpc("kern_mitteilungen_beanspruchen", { anzahl: MAX_PRO_LAUF })),
  holeAbos: async (empfaenger) =>
    ok(await db.from("kern_push_abos").select("id, endpoint, p256dh, auth_schluessel").eq("benutzer", empfaenger)),
  sende: async (abo, nutzlast) => {
    try {
      const r = await sendNotification(
        { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth_schluessel } },
        nutzlast,
        { TTL: 86400, urgency: "high" },
      );
      return { status: r.statusCode };
    } catch (e) {
      if (typeof e?.statusCode === "number") return { status: e.statusCode };
      throw e;
    }
  },
  // gesendet_um steht schon (beansprucht); hier nur das Ergebnis.
  markiere: async (id, fehler) => {
    ok(await db.from("kern_mitteilungen").update({ fehler }).eq("id", id));
  },
  loescheAbo: async (id) => {
    ok(await db.from("kern_push_abos").delete().eq("id", id));
  },
};

Deno.serve(async (anfrage) => {
  const { data: erlaubt, error } = await db.rpc("kern_push_token_ok", { t: anfrage.headers.get("x-cron-token") ?? "" });
  if (error) console.error("kern_push_token_ok fehlgeschlagen", error.message);
  if (erlaubt !== true) return new Response("nicht erlaubt", { status: 401 });
  const ergebnis = await verarbeite(deps);
  return Response.json(ergebnis);
});
