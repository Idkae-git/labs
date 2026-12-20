import { test, expect } from "@playwright/test";
test("Inscription, projet partagé et message public", async ({ page }) => {
  const name = "station" + Math.random().toString(36).slice(2, 12);
  await page.goto("/#account");
  await page.getByLabel("Accès au compte").selectOption("register");
  await page.getByLabel("Pseudo", { exact: true }).fill(name);
  await page.getByLabel(/Mot de passe/).fill("Essai-station-12345");
  await page.getByText("Continuer", { exact: true }).click();
  await expect(page.getByText("Se déconnecter")).toBeVisible();
  await page.goto("/#crypto");
  page.once("dialog", (d) => d.accept(name));
  await page.getByText("Sauvegarder l’entrée").click();
  await expect(
    page.getByRole("status").filter({ hasText: "Projet sauvegardé" }),
  ).toBeVisible();
  await page.goto("/#community");
  await page.getByText("Partager dans la galerie").click();
  await expect(page.getByText("Ouvrir une copie").first()).toBeVisible();
  await page.getByLabel("Votre message").fill(name + " communiqué");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(
    page.getByText(name + " communiqué", { exact: true }),
  ).toBeVisible();
  await page.goto("/#account");
  await page.getByText("Se déconnecter").click();
  await expect(page.getByLabel("Accès au compte")).toBeVisible();
});
