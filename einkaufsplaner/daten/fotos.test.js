// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { oeffneFotos } from "./fotos.js";

afterEach(() => localStorage.clear());

/** Speicher-Attrappe: zählt angefragte Links. */
function speicher() {
  const bucket = {
    createSignedUrls: vi.fn(async (/** @type {string[]} */ ids) => ({
      data: ids.map((id) => ({ path: id, signedUrl: `https://x.invalid/${id}` })),
      error: null,
    })),
    upload: vi.fn(async () => ({ error: null })),
    remove: vi.fn(async () => ({ error: null })),
  };
  return { bucket, sb: { storage: { from: () => bucket } } };
}

test("vorladen holt nur fehlende Links und merkt sie über den Start hinaus", async () => {
  const { bucket, sb } = speicher();
  const f = oeffneFotos(sb, "bilder", "app");
  await f.vorladen(["a", "a", "b"]);
  expect(bucket.createSignedUrls).toHaveBeenCalledWith(["a", "b"], expect.any(Number));
  expect(f.url("a")).toBe("https://x.invalid/a");
  await f.vorladen(["a"]);
  expect(bucket.createSignedUrls).toHaveBeenCalledTimes(1);
  expect(oeffneFotos(sb, "bilder", "app").url("b")).toBe("https://x.invalid/b");
});

test("hochladen legt eine neue Datei unter dem App-Ordner an, loeschen entfernt sie", async () => {
  const { bucket, sb } = speicher();
  const f = oeffneFotos(sb, "bilder", "app");
  const up = await f.hochladen(new Blob(["x"], { type: "image/jpeg" }));
  expect(up.id).toMatch(/^app\/[0-9a-f-]{36}\.jpg$/);
  expect(up.sizeBytes).toBe(1);
  await f.loeschen(up.id);
  expect(bucket.remove).toHaveBeenCalledWith([up.id]);
  expect(f.url(up.id)).toBe("");
});

test("ohne Speicher (Demo) gibt es keine Links und kein Hochladen", async () => {
  const f = oeffneFotos(null, "bilder", "app");
  await f.vorladen(["a"]);
  expect(f.url("a")).toBe("");
  expect(f.kannHochladen).toBe(false);
});
