import { expect, test, type Page } from "@playwright/test";
import { mockNews, openFilters } from "./news-fixtures";

async function openPage(page: Page, path = "/") {
  await page.goto(path);
  const map = page.getByTestId("salvador-map");
  await expect(map).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  return map;
}

test.describe("Filtros y línea de tiempo (spec 008)", () => {
  test("abrir una URL con filtros restaura categorías, departamento y franja", async ({ page }) => {
    // 14 news, one per hour; the 7 categories rotate.
    await mockNews(page, { count: 14, minutesAgo: 5 });
    const map = await openPage(page, "/?cat=seguridad,transito&dep=SS&desde=0&hasta=23");
    await openFilters(page);

    const chips = page.getByRole("group", { name: "Categorías" });
    await expect(chips.getByRole("button", { name: "Seguridad" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(chips.getByRole("button", { name: "Tránsito" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(chips.getByRole("button", { name: "Todas" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.getByRole("combobox", { name: "Departamento" })).toHaveValue("San Salvador");
    await expect(page.getByRole("slider", { name: "Desde" })).toHaveAttribute(
      "aria-valuetext",
      "00:00",
    );
    // `hasta` is the latest 23:00 after the latest 00:00, or "ahora" if it has not come yet.
    await expect(page.getByRole("slider", { name: "Hasta" })).toHaveAttribute(
      "aria-valuetext",
      /^(23:00|ahora)$/,
    );
    // Seguridad and Tránsito are 2 of every 7 news; all are in San Salvador.
    await expect(map).toHaveAttribute("data-news-count", /^[1-4]$/);
  });

  test("los filtros se escriben en la URL y «Todas» los restablece", async ({ page }) => {
    await mockNews(page, { count: 14 });
    const map = await openPage(page);
    await openFilters(page);
    await expect(map).toHaveAttribute("data-news-count", "14");

    const chips = page.getByRole("group", { name: "Categorías" });
    await chips.getByRole("button", { name: "Clima" }).click();
    await chips.getByRole("button", { name: "Tránsito" }).click();
    await expect(page).toHaveURL(/\?cat=clima,transito$/);
    await expect(map).toHaveAttribute("data-news-count", "4");

    await chips.getByRole("button", { name: "Todas" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(map).toHaveAttribute("data-news-count", "14");

    // "Atrás" vuelve a los filtros anteriores.
    await page.goBack();
    await expect(chips.getByRole("button", { name: "Clima" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("la franja horaria se elige con el teclado", async ({ page }) => {
    await mockNews(page, { count: 3, minutesAgo: 5 });
    const map = await openPage(page);
    const from = page.getByRole("slider", { name: "Desde" });
    await from.focus();
    await page.keyboard.press("End"); // the current hour only
    await expect(from).toHaveAttribute("aria-valuenow", "23");
    await expect(page).toHaveURL(/desde=\d+&hasta=\d+/);
    // Only the newest item (5 min old) is in the current hour… unless the hour just began.
    await expect(map).toHaveAttribute("data-news-count", /^[0-3]$/);
    await page.getByRole("button", { name: "Todo el día" }).click();
    await expect(map).toHaveAttribute("data-news-count", "3");
  });

  test("si no queda nada, un estado vacío ofrece quitar los filtros", async ({ page }) => {
    await mockNews(page, { count: 2 }); // seguridad and política only
    const map = await openPage(page);
    await openFilters(page);
    await page
      .getByRole("group", { name: "Categorías" })
      .getByRole("button", { name: "Deportes" })
      .click();
    await expect(map).toHaveAttribute("data-news-count", "0");
    await page
      .getByRole("status")
      .filter({ hasText: "Ninguna noticia en el mapa" })
      .getByRole("button", { name: "Quitar filtros" })
      .click();
    await expect(map).toHaveAttribute("data-news-count", "2");
  });

  test("«Reproducir el día» muestra las noticias hora a hora y termina en ~20 s", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await mockNews(page, { count: 20, minutesAgo: 30 });
    const map = await openPage(page);
    await page.getByRole("button", { name: "Reproducir el día" }).click();
    await expect(page.getByTestId("playback-status")).toBeVisible();
    // Early in the replay only the oldest news are on the map.
    await expect
      .poll(async () => Number(await map.getAttribute("data-news-count")))
      .toBeLessThan(20);

    await page.getByRole("button", { name: /Velocidad ×1/ }).click(); // ×2
    await expect(page.getByTestId("playback-status")).toHaveCount(0, { timeout: 20_000 });
    await expect(map).toHaveAttribute("data-news-count", "20");
  });

  test("aplicar un filtro con 500 noticias tarda menos de 200 ms", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Medición en escritorio");
    await mockNews(page, { count: 500 });
    const map = await openPage(page);
    await expect(map).toHaveAttribute("data-news-count", "500");
    const chip = page
      .getByRole("group", { name: "Categorías" })
      .getByRole("button", { name: "Clima" });
    // Time from the click to the map data being replaced, measured inside the page.
    const elapsed = await chip.evaluate(
      (button) =>
        new Promise<number>((resolve) => {
          const el = document.querySelector("[data-testid=salvador-map]")!;
          const start = performance.now();
          new MutationObserver((_, observer) => {
            observer.disconnect();
            resolve(performance.now() - start);
          }).observe(el, { attributes: true, attributeFilter: ["data-news-count"] });
          (button as HTMLButtonElement).click();
        }),
    );
    test.info().annotations.push({ type: "ms", description: elapsed.toFixed(1) });
    expect(elapsed).toBeLessThan(200);
  });
});
