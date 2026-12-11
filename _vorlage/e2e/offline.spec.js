import { expect, test } from "@playwright/test";

const SEITE = "/_vorlage/?demo";

test("startet nach einem Besuch mit Netz auch offline", async ({ page, context }) => {
  await page.goto(SEITE);
  await expect(page.locator("#vl-liste .b-zeile").first()).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  // Alles, was die Seite beim ersten Laden geholt hat (auch vor der Übernahme durch den Service Worker), liegt im Speicher.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const urls = [location.href, ...performance.getEntriesByType("resource").map((e) => e.name)];
        const eigene = urls.filter((u) => new URL(u).origin === location.origin);
        const treffer = await Promise.all(eigene.map((u) => caches.match(u)));
        return eigene.length > 5 && treffer.every(Boolean);
      }),
    )
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#vl-liste .b-zeile").first()).toBeVisible();
  await expect(page.locator("#vl-offline")).toBeVisible();

  const zeile = page.locator(".b-zeile", { hasText: "Probe-Eintrag ohne Zeit" });
  await zeile.getByRole("checkbox").click();
  await expect(zeile).toHaveClass(/vl-erledigt/);

  await context.setOffline(false);
  await expect(page.locator("#vl-offline")).toBeHidden();
});
