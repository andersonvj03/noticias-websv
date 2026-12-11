import { mockNews } from "./news-fixtures";
import { expect, test } from "@playwright/test";

// No database in CI: serve an empty news window.
test.beforeEach(({ page }) => mockNews(page, { count: 0 }));

test.describe("Página base", () => {
  test("muestra cabecera, mapa y feed sin errores de consola", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Noticias Interactivas");
    await expect(
      page.getByRole("region", { name: "Mapa de noticias de El Salvador" }),
    ).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Hoy en El Salvador" })).toBeAttached();
    expect(errors).toEqual([]);
  });

  test("el conmutador cambia de tema y lo recuerda al recargar", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    const toggle = page.getByRole("button", { name: /modo (claro|oscuro)/i });

    // A click that lands before hydration does nothing; retry until the theme is applied.
    await expect(async () => {
      await toggle.click();
      await expect(html).toHaveAttribute("data-theme", /^(light|dark)$/, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    const theme = await html.getAttribute("data-theme");
    const label = theme === "light" ? "Cambiar a modo oscuro" : "Cambiar a modo claro";
    await expect(toggle).toHaveAttribute("aria-label", label);

    await page.reload();
    await expect(html).toHaveAttribute("data-theme", theme ?? "");
  });

  test("no hay scroll horizontal", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
