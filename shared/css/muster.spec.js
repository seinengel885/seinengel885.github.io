import { expect, test } from "@playwright/test";

/** @param {import('@playwright/test').Page} page */
async function oeffne(page) {
  /** @type {string[]} */
  const fehler = [];
  page.on("console", (m) => m.type() === "error" && fehler.push(m.text()));
  page.on("pageerror", (e) => fehler.push(e.message));
  await page.goto("/shared/css/muster.html");
  return fehler;
}

/** @param {import('@playwright/test').Page} page @param {string} name */
const token = (page, name) =>
  page.evaluate((n) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${n})`;
    document.body.append(probe);
    const wert = getComputedStyle(probe).color;
    probe.remove();
    return wert;
  }, name);

test("Knopf nutzt --akzent, Feld hat 16px, keine Konsolenfehler", async ({ page }) => {
  const fehler = await oeffne(page);
  const knopf = page.getByRole("button", { name: "Speichern" });
  await expect(knopf).toHaveCSS("background-color", await token(page, "--akzent"));
  await expect(page.locator(".b-feld").first()).toHaveCSS("font-size", "16px");
  expect(fehler).toEqual([]);
});

test.describe("Dunkelmodus", () => {
  test.use({ colorScheme: "dark" });
  test("--grund weicht vom hellen Wert ab", async ({ page }) => {
    await oeffne(page);
    const dunkel = await token(page, "--grund");
    await page.emulateMedia({ colorScheme: "light" });
    expect(await token(page, "--grund")).not.toBe(dunkel);
    await expect(page.locator("body")).toHaveCSS("background-color", await token(page, "--grund"));
  });
});
