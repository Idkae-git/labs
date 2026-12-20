import { test, expect } from "@playwright/test";
test("Parcours des ateliers, relais et persistance", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ateliers" })).toBeVisible();
  for (const lab of ["morse", "radio", "network", "logic", "crypto"]) {
    await page.goto("/#" + lab);
    await expect(page.locator(".labhead h1")).toContainText("Lab");
    await expect(page.locator("main button:visible").first()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
  await page.goto("/#missions");
  await page
    .locator("article")
    .filter({ hasText: "Relais Morse" })
    .getByText("Commencer")
    .click();
  await page.getByRole("button", { name: "Encoder", exact: true }).click();
  await page.getByText("Vers Crypto Lab", { exact: true }).click();
  await page.getByRole("button", { name: "Déchiffrer", exact: true }).click();
  await expect(page.getByLabel("Sortie")).toHaveValue("SIGNAL");
  page.once("dialog", (d) => d.accept("Mon essai"));
  await page.getByText("Sauvegarder l’entrée").click();
  await page.goto("/#projects");
  await expect(page.getByText("Mon essai", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Mon essai", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test("Cache individuel hors connexion", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.goto("/#crypto");
  await page.reload();
  await page.getByRole("button", { name: "Chiffrer", exact: true }).click();
  await expect(page.getByLabel("Sortie")).toHaveValue("VLJQDO");
});
