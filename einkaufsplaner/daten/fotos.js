/* Fotos im privaten Speicher (Bucket), Zugriff über zeitlich begrenzte Links.
   Links bleiben über App-Starts gleich (localStorage), damit der Browser die Fotos aus seinem Speicher nimmt;
   erneuert wird ein Link erst, wenn er in weniger als einem Tag abläuft. */

const GUELTIG_S = 60 * 60 * 24 * 7;
const TAG_MS = 864e5;

/**
 * @typedef {{ url: (id: string) => string, vorladen: (ids: string[]) => Promise<void>,
 *   hochladen: (blob: Blob) => Promise<{ id: string, sizeBytes: number }>, loeschen: (id: string) => Promise<void>,
 *   kannHochladen: boolean }} Fotos
 */

/**
 * Öffnet den Fotospeicher. Ohne Client (Demo) gibt es keine Links und kein Hochladen.
 * @param {any} sb Supabase-Client oder `null`
 * @param {string} bucket
 * @param {string} app Ordner im Bucket und Teil des Speicherschlüssels
 * @returns {Fotos}
 */
export function oeffneFotos(sb, bucket, app) {
  const schluessel = `haus-fotolinks-${app}`;
  /** @type {Map<string, { u: string, x: number }>} */
  const links = new Map();
  try {
    for (const [id, v] of Object.entries(JSON.parse(localStorage.getItem(schluessel) ?? "{}")))
      if (v.x - Date.now() > TAG_MS) links.set(id, v);
  } catch {}
  const merken = () => {
    try {
      localStorage.setItem(schluessel, JSON.stringify(Object.fromEntries(links)));
    } catch {}
  };
  const frisch = (/** @type {string} */ id) => (links.get(id)?.x ?? 0) - Date.now() > TAG_MS;

  async function vorladen(/** @type {string[]} */ ids) {
    const fehlt = [...new Set(ids)].filter((id) => id && !frisch(id));
    if (!sb || !fehlt.length) return;
    const { data, error } = await sb.storage.from(bucket).createSignedUrls(fehlt, GUELTIG_S);
    if (error) throw error;
    const x = Date.now() + GUELTIG_S * 1000;
    for (const r of data ?? []) if (r.signedUrl) links.set(r.path, { u: r.signedUrl, x });
    merken();
  }

  return {
    url: (id) => links.get(id)?.u ?? "",
    vorladen,
    kannHochladen: !!sb,
    async hochladen(blob) {
      const endung = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
      const id = `${app}/${crypto.randomUUID()}.${endung}`;
      const { error } = await sb.storage
        .from(bucket)
        .upload(id, blob, { contentType: blob.type || "image/jpeg", upsert: false });
      if (error) throw error;
      await vorladen([id]).catch(() => {});
      return { id, sizeBytes: blob.size };
    },
    async loeschen(id) {
      const { error } = await sb.storage.from(bucket).remove([id]);
      if (error) throw error;
      links.delete(id);
      merken();
    },
  };
}
