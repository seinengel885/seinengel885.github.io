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
  holeFaellige: async () =>
    ok(
      await db
        .from("kern_mitteilungen")
        .select("id, empfaenger, titel, text, ziel_url")
        .is("gesendet_um", null)
        .lte("faellig_um", new Date().toISOString())
        .order("faellig_um")
        .limit(MAX_PRO_LAUF),
    ),
  holeAbos: async (empfaenger) =>
    ok(await db.from("kern_push_abos").select("id, endpoint, p256dh, auth_schluessel").eq("benutzer", empfaenger)),
  sende: async (abo, nutzlast) => {
    try {
      const r = await sendNotification(
        { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth_schluessel } },
        nutzlast,
      );
      return { status: r.statusCode };
    } catch (e) {
      if (typeof e?.statusCode === "number") return { status: e.statusCode };
      throw e;
    }
  },
  markiere: async (id, fehler) => {
    ok(await db.from("kern_mitteilungen").update({ gesendet_um: new Date().toISOString(), fehler }).eq("id", id));
  },
  loescheAbo: async (id) => {
    ok(await db.from("kern_push_abos").delete().eq("id", id));
  },
};

Deno.serve(async (anfrage) => {
  const { data: erlaubt } = await db.rpc("kern_push_token_ok", { t: anfrage.headers.get("x-cron-token") ?? "" });
  if (erlaubt !== true) return new Response("nicht erlaubt", { status: 401 });
  const ergebnis = await verarbeite(deps);
  return Response.json(ergebnis);
});
