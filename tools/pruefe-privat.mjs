import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { dateiliste } from "./pruefe-dateien.mjs";

/** Adressen, die öffentlich sein dürfen (GitHub-noreply, Claude). */
const NEUTRALE_MAIL = /(@users\.noreply\.github\.com|^noreply@(github|anthropic)\.com)$/i;
const JWT = /eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]*/g;

/** @param {string} text */
function enthaeltAdminJwt(text) {
  for (const treffer of text.matchAll(JWT)) {
    try {
      if (Buffer.from(treffer[1], "base64url").toString("utf8").includes("service_role")) return true;
    } catch {
      /* kein lesbarer JWT */
    }
  }
  return false;
}

/** @param {string} wort */
function maskiere(wort) {
  return wort.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Prüft einen Text auf persönliche Begriffe (nur ganze Wörter) und geheime Schlüssel.
 * @param {string} quelle z. B. "pfad:zeile" oder "commit abc1234"
 * @param {string} text
 * @param {string[]} begriffe kleingeschrieben
 * @returns {string[]}
 */
export function pruefeText(quelle, text, begriffe) {
  const meldungen = [];
  for (const begriff of begriffe) {
    const muster = new RegExp(`(?<![\\p{L}\\p{N}])${maskiere(begriff)}(?![\\p{L}\\p{N}])`, "iu");
    if (muster.test(text)) meldungen.push(`${quelle} persönlicher Begriff „${begriff}“`);
  }
  if (/sb_secret_[\w-]{10,}/.test(text)) meldungen.push(`${quelle} geheimer Schlüssel (sb_secret)`);
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text))
    meldungen.push(`${quelle} geheimer Schlüssel (privater Schlüssel)`);
  if (/\bsbp_[0-9a-f]{20,}/.test(text)) meldungen.push(`${quelle} geheimer Schlüssel (Supabase-Zugangstoken)`);
  if (/VAPID_PRIVATE_KEY["']?\s*[=:]\s*["']?[\w-]{40,}/i.test(text))
    meldungen.push(`${quelle} geheimer Schlüssel (privater VAPID-Schlüssel)`);
  if (enthaeltAdminJwt(text)) meldungen.push(`${quelle} geheimer Schlüssel (JWT mit service_role)`);
  return meldungen;
}

/** @param {string[]} argumente */
const git = (argumente) =>
  execFileSync("git", argumente, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });

/** `.privat-wortliste.txt` hier, sonst im Haupt-Klon (Worktrees haben keine eigene). */
function standardListe() {
  const hier = ".privat-wortliste.txt";
  if (existsSync(hier)) return hier;
  try {
    return join(dirname(git(["rev-parse", "--git-common-dir"]).trim()), hier);
  } catch {
    return hier;
  }
}

/**
 * Liest die Wortliste (Pfad aus PRIVAT_WORTLISTE, sonst .privat-wortliste.txt).
 * @param {Record<string, string | undefined>} env
 * @returns {{ begriffe: string[], fehlt: boolean }}
 */
export function ladeBegriffe(env) {
  const pfad = env.PRIVAT_WORTLISTE || standardListe();
  if (!existsSync(pfad)) return { begriffe: [], fehlt: true };
  const begriffe = readFileSync(pfad, "utf8")
    .split("\n")
    .map((zeile) => zeile.trim().toLowerCase())
    .filter((zeile) => zeile && !zeile.startsWith("#"));
  return { begriffe, fehlt: begriffe.length === 0 };
}

/** @param {string} pfad */
const ausgenommen = (pfad) => pfad.startsWith("shared/vendor/") || pfad === "package-lock.json";

/** @param {string[]} begriffe */
function pruefeDateien(begriffe) {
  const pfade = dateiliste().filter((p) => !ausgenommen(p));
  const meldungen = [];
  for (const pfad of pfade) {
    meldungen.push(...pruefeText(`${pfad} (Dateipfad)`, pfad, begriffe));
    const daten = readFileSync(pfad);
    if (daten.includes(0)) continue;
    const zeilen = daten.toString("utf8").split("\n");
    for (let i = 0; i < zeilen.length; i++) meldungen.push(...pruefeText(`${pfad}:${i + 1}`, zeilen[i], begriffe));
  }
  return meldungen;
}

/**
 * Namen und Nachricht eines Commits.
 * @param {string} sha
 * @param {string[]} begriffe
 */
function pruefeAngaben(sha, begriffe) {
  const quelle = `commit ${sha.slice(0, 7)}`;
  const [autor, committer, ...nachricht] = git(["show", "-s", "--format=%an%n%cn%n%B", sha]).split("\n");
  return pruefeText(quelle, [autor, committer, ...nachricht].join("\n"), begriffe);
}

/**
 * Nur beim Push: ältere, schon veröffentlichte Commits tragen noch andere Adressen.
 * @param {string} sha
 */
function pruefeAdressen(sha) {
  const mails = git(["show", "-s", "--format=%ae%n%ce", sha]).trim().split("\n");
  if (mails.every((mail) => NEUTRALE_MAIL.test(mail))) return [];
  return [
    `commit ${sha.slice(0, 7)} private Mailadresse (git config user.email auf die GitHub-noreply-Adresse setzen)`,
  ];
}

/**
 * Was ein Commit hinzufügt: Dateipfade und neue Zeilen. So fällt auch auf, was ein späterer Commit wieder entfernt.
 * @param {string} sha
 * @param {string[]} begriffe
 */
function pruefeInhalt(sha, begriffe) {
  // Der Commit steht vor den Zusätzen: alles nach „--“ liest Git als Pfad.
  const zeige = (/** @type {string[]} */ ...a) =>
    git([
      "-c",
      "core.quotepath=off",
      "show",
      "--format=",
      "--no-renames",
      "--diff-merges=first-parent",
      "--diff-filter=AM",
      sha,
      ...a,
    ]);
  const meldungen = [];
  for (const pfad of zeige("--name-only").split("\n").filter(Boolean)) {
    if (ausgenommen(pfad)) continue;
    const quelle = `commit ${sha.slice(0, 7)} ${pfad}`;
    meldungen.push(...pruefeText(`${quelle} (Dateipfad)`, pfad, begriffe));
    const neu = zeige("--no-color", "-U0", "--", pfad)
      .split("\n")
      .filter((z) => z.startsWith("+") && !z.startsWith("+++"));
    for (const zeile of neu) meldungen.push(...pruefeText(quelle, zeile.slice(1), begriffe));
  }
  return meldungen;
}

/** @param {string[]} begriffe */
function pruefeCommits(begriffe) {
  const basis = process.env.PRIVAT_BASIS || "origin/main";
  let liste;
  try {
    liste = git(["rev-list", `${basis}..HEAD`]);
  } catch {
    console.error(`Hinweis: Basis ${basis} nicht gefunden, Commits nicht geprüft.`);
    return [];
  }
  return liste
    .split("\n")
    .filter(Boolean)
    .flatMap((sha) => pruefeAngaben(sha, begriffe));
}

/**
 * pre-push: jeder Commit, der noch auf keinem Remote liegt.
 * @param {string} eingabe Zeilen „lokaler-ref sha remote-ref sha“, wie Git sie dem Hook übergibt
 * @param {string[]} begriffe
 */
function pruefePush(eingabe, begriffe) {
  const spitzen = eingabe
    .split("\n")
    .map((zeile) => zeile.split(" ")[1])
    .filter((sha) => sha && !/^0+$/.test(sha));
  if (!spitzen.length) return [];
  return git(["rev-list", ...spitzen, "--not", "--remotes"])
    .split("\n")
    .filter(Boolean)
    .flatMap((sha) => [...pruefeAngaben(sha, begriffe), ...pruefeAdressen(sha), ...pruefeInhalt(sha, begriffe)]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { begriffe, fehlt } = ladeBegriffe(process.env);
  if (fehlt) {
    console.log(
      "Wortliste fehlt: .privat-wortliste.txt aus Tabelle kern_privat_begriffe anlegen (CI: Secret PRIVAT_WORTLISTE).",
    );
    process.exit(1);
  }
  const meldungen = process.argv.includes("--push")
    ? pruefePush(readFileSync(0, "utf8"), begriffe)
    : [...pruefeDateien(begriffe), ...pruefeCommits(begriffe)];
  if (meldungen.length) {
    console.log(meldungen.join("\n"));
    process.exitCode = 1;
  }
}
