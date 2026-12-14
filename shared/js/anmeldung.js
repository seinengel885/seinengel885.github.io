import { h } from "./dom.js";
import { client, SITZUNG_SCHLUESSEL } from "./supabase.js";
import { folgeTastatur } from "./viewport.js";

/** @typedef {{ id: string, email: string, name: string }} Person */

const INFO_MAIL = "Gib deine E-Mail-Adresse ein. Du bekommst eine Mail mit einem Anmeldelink und einem Code.";
const INFO_CODE = "Die Mail ist unterwegs. Tippe auf den Link in der Mail oder gib hier den Code ein.";

/**
 * Übersetzt Fehler der Anmeldung in verständlichen Text.
 * @param {any} err
 * @returns {string}
 */
function fehlertext(err) {
  const m = String(err?.message || err || "");
  if (/not allowed|Database error saving new user|Registrierung/i.test(m))
    return "Diese Adresse ist nicht freigeschaltet.";
  if (/rate limit|too many|security purposes/i.test(m))
    return "Gerade wurden zu viele Mails verschickt. Bitte etwas später nochmal versuchen.";
  if (/not authorized/i.test(m))
    return "An diese Adresse kann Supabase noch keine Mail schicken (eigener Mailserver fehlt).";
  if (/expired|invalid/i.test(m)) return "Der Code stimmt nicht oder ist abgelaufen.";
  if (/sending .*email|smtp/i.test(m))
    return "Die Mail konnte nicht verschickt werden. Bitte die Mail-Einstellungen in Supabase prüfen.";
  if (/fetch|network/i.test(m)) return "Keine Verbindung. Bitte Internet prüfen.";
  return m || "Das hat nicht geklappt.";
}

/** @param {string} mail */
function merkeMail(mail) {
  try {
    localStorage.setItem("haus-email", mail);
  } catch {}
}
function gemerkteMail() {
  try {
    return localStorage.getItem("haus-email") || "";
  } catch {
    return "";
  }
}

/**
 * Zeigt die Anmeldung (E-Mail, dann Code) als Vollfläche und entfernt sie nach Erfolg.
 * @param {any} sb
 * @param {string} meldung
 * @returns {() => void} entfernt die Fläche wieder
 */
function zeigeAnmeldung(sb, meldung) {
  let schritt = "mail";
  const info = h("p", { class: "b-vollflaeche__text" }, INFO_MAIL);
  const mail = /** @type {HTMLInputElement} */ (
    h("input", {
      class: "b-feld",
      type: "email",
      autocomplete: "email",
      inputmode: "email",
      placeholder: "E-Mail",
      value: gemerkteMail(),
    })
  );
  const code = /** @type {HTMLInputElement} */ (
    h("input", {
      class: "b-feld",
      type: "text",
      inputmode: "numeric",
      autocomplete: "one-time-code",
      maxlength: "10",
      placeholder: "Code aus der Mail",
      hidden: true,
    })
  );
  const fehler = h("p", { class: "b-fehlertext", role: "alert" }, meldung);
  const weiter = /** @type {HTMLButtonElement} */ (h("button", { class: "b-knopf", type: "submit" }, "Mail schicken"));
  const zurueck = h(
    "button",
    { class: "b-knopf b-knopf--leise", type: "button", hidden: true },
    "Andere Adresse / neue Mail",
  );

  /** @param {string} s */
  const setze = (s) => {
    schritt = s;
    const imCode = s === "code";
    code.hidden = zurueck.hidden = !imCode;
    mail.disabled = imCode;
    weiter.textContent = imCode ? "Anmelden" : "Mail schicken";
    info.textContent = imCode ? INFO_CODE : INFO_MAIL;
    (imCode ? code : mail).focus();
  };
  zurueck.addEventListener("click", () => {
    fehler.textContent = "";
    setze("mail");
  });

  const formular = h(
    "form",
    { class: "b-vollflaeche__form", novalidate: true },
    h("h1", { class: "b-vollflaeche__titel" }, "Anmelden"),
    info,
    mail,
    code,
    weiter,
    zurueck,
    fehler,
  );
  formular.addEventListener("submit", async (e) => {
    e.preventDefault();
    fehler.textContent = "";
    weiter.disabled = true;
    const adresse = mail.value.trim().toLowerCase();
    try {
      if (schritt === "mail") {
        if (!/^\S+@\S+\.\S+$/.test(adresse)) throw new Error("Bitte eine gültige E-Mail-Adresse eingeben.");
        merkeMail(adresse);
        const { error } = await sb.auth.signInWithOtp({
          email: adresse,
          options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname },
        });
        if (error) throw error;
        setze("code");
      } else {
        const token = code.value.replace(/\s/g, "");
        const { error } = await sb.auth.verifyOtp({ email: adresse, token, type: "email" });
        if (error) throw error;
      }
    } catch (err) {
      fehler.textContent = fehlertext(err);
    } finally {
      weiter.disabled = false;
    }
  });

  const flaeche = h("div", { class: "b-vollflaeche", id: "anmeldung" }, formular);
  document.body.append(flaeche);
  const folgeEnde = folgeTastatur(flaeche);
  return () => {
    folgeEnde();
    flaeche.remove();
  };
}

/**
 * Der Anzeigename steht in `allowed_users` (jede Person sieht nur ihre Zeile) und wird für offline gemerkt.
 * Ist er schon gemerkt, wartet der Start nicht auf den Server (ohne Netz versucht supabase-js mehrere Sekunden);
 * der frische Name ersetzt den gemerkten im Hintergrund.
 * @param {any} sb
 * @param {string} email
 * @returns {Promise<string>}
 */
async function namenHolen(sb, email) {
  /** @type {string} */
  let gemerkt = "";
  try {
    gemerkt = localStorage.getItem("haus-name") || "";
  } catch {}
  const frisch = (async () => {
    try {
      const name = (await sb.from("allowed_users").select("name").maybeSingle()).data?.name || "";
      if (name) localStorage.setItem("haus-name", name);
      return name;
    } catch {
      return "";
    }
  })();
  return gemerkt || (await frisch) || String(email || "").split("@")[0];
}

/**
 * Netzfehler beim Lesen der Sitzung: supabase-js kann ein abgelaufenes Token ohne Netz nicht erneuern,
 * meldet dann `AuthRetryableFetchError` und behält die gespeicherte Sitzung (beim nächsten Netz erneuert es sie selbst).
 * @param {any} error
 * @returns {boolean}
 */
const istNetzfehler = (error) => !!error && (error.name === "AuthRetryableFetchError" || navigator.onLine === false);

/**
 * Die von supabase-js gespeicherte Sitzung, auch wenn ihr Token abgelaufen ist.
 * @returns {any}
 */
function gespeicherteSitzung() {
  try {
    const s = JSON.parse(localStorage.getItem(SITZUNG_SCHLUESSEL) ?? "null");
    return s?.user?.id ? s : null;
  } catch {
    return null;
  }
}

/**
 * Meldet an: vorhandene (auch offline gespeicherte) Sitzung, sonst E-Mail-Code. Erfüllt sich, sobald jemand angemeldet ist.
 * @returns {Promise<Person>}
 */
export async function anmelden() {
  const sb = client();
  /** @type {(() => void)[]} */
  const entferner = [];
  // Abmeldung (anderer Tab, Ablauf der Sitzung) lädt die Seite neu.
  sb.auth.onAuthStateChange((/** @type {string} */ ereignis) => {
    if (ereignis === "SIGNED_OUT") location.reload();
  });
  // Mit gespeicherter Sitzung nicht auf eine Token-Erneuerung warten, die ohne (oder mit wackligem) Netz bis zu 30 s
  // wiederholt wird: offline sofort, sonst höchstens 4 s.
  const gespeichert = gespeicherteSitzung();
  const zuLange = {
    data: { session: null },
    error: { name: "AuthRetryableFetchError", message: "Zeitüberschreitung" },
  };
  const { data, error } =
    gespeichert && navigator.onLine === false
      ? zuLange
      : await Promise.race([
          sb.auth.getSession(),
          ...(gespeichert ? [new Promise((fertig) => setTimeout(() => fertig(zuLange), 4000))] : []),
        ]);
  // Offline gilt die gespeicherte Person als angemeldet; die Maske erscheint nur ohne gespeicherte Sitzung.
  const vorhanden = data?.session ?? (istNetzfehler(error) ? gespeicherteSitzung() : null);
  if (error && !vorhanden) console.error("Sitzung konnte nicht gelesen werden:", error);
  /** @type {Promise<any>} */
  const sitzung = vorhanden
    ? Promise.resolve(vorhanden)
    : new Promise((fertig) => {
        const { data: abo } = sb.auth.onAuthStateChange((/** @type {string} */ _ereignis, /** @type {any} */ s) => {
          if (s) {
            abo.subscription.unsubscribe();
            fertig(s);
          }
        });
        const p = new URLSearchParams(location.search);
        const err = p.get("error_description");
        entferner.push(zeigeAnmeldung(sb, err ? `Der Link hat nicht funktioniert: ${err}` : ""));
      });
  const s = await sitzung;
  for (const entfernen of entferner) entfernen();
  return { id: s.user.id, email: s.user.email, name: await namenHolen(sb, s.user.email) };
}

/**
 * Meldet auf diesem Gerät ab (`scope: "local"`, geht ohne Netz), räumt auf und lädt die Seite neu.
 * Schlägt die Abmeldung fehl, bleibt alles unverändert und der Fehler wird geworfen.
 * Der Aufräum-Schritt läuft erst danach; scheitert er, ist man trotzdem abgemeldet.
 * @param {() => Promise<unknown>} [aufraeumen] z. B. lokalen Speicher leeren
 * @returns {Promise<void>}
 */
export async function abmelden(aufraeumen) {
  const { error } = await client().auth.signOut({ scope: "local" });
  if (error) throw error;
  try {
    localStorage.removeItem("haus-name");
    await aufraeumen?.();
  } catch (fehler) {
    console.error("Aufräumen beim Abmelden fehlgeschlagen:", fehler);
  } finally {
    location.reload();
  }
}
