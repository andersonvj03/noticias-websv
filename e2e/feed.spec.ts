import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { mockNews, reloadFeedFromMock } from "./news-fixtures";

type Snap = "peek" | "half" | "full";

/** On phones the feed is a bottom sheet: the handle cycles peek → half → full. */
async function setSheet(page: Page, snap: Snap) {
  const handle = page.locator("[data-sheet-handle]");
  if (!(await handle.isVisible())) return;
  const sheet = page.locator("[data-sheet]");
  for (let i = 0; i < 3 && (await sheet.getAttribute("data-sheet")) !== snap; i++) {
    await handle.click();
  }
  await expect(sheet).toHaveAttribute("data-sheet", snap);
}

/** Opens the page with the feed visible (half-open sheet on phones), loaded from the mock. */
async function openPage(page: Page) {
  await page.goto("/");
  const map = page.getByTestId("salvador-map");
  await expect(map).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await setSheet(page, "half");
  await reloadFeedFromMock(page);
  return map;
}

const feedCards = (page: Page) => page.locator("#feed-list article");

test.describe("Feed lateral (spec 007)", () => {
  test("lista las noticias con categoría, lugar, medio y hora; la pestaña Nacional muestra las que no tienen ubicación", async ({
    page,
  }) => {
    await mockNews(page, { count: 5, national: 3, minutesAgo: 12 });
    await openPage(page);

    await expect(feedCards(page)).toHaveCount(5);
    const first = feedCards(page).first();
    await expect(first.getByRole("heading")).toContainText("Noticia de prueba 1");
    await expect(first).toContainText("Seguridad");
    await expect(first).toContainText("San Salvador");
    await expect(first).toContainText("Medio de Prueba · hace 12 min");
    const link = first.getByRole("link");
    await expect(link).toHaveAttribute("href", /example\.com/);
    await expect(link).toHaveAttribute("target", "_blank");

    await page.getByRole("tab", { name: "Nacional" }).click();
    await expect(feedCards(page)).toHaveCount(3);
    await expect(feedCards(page).first()).toContainText("Nacional");
    await expect(
      feedCards(page)
        .first()
        .getByRole("button", { name: /Ver en el mapa/ }),
    ).toHaveCount(0);
  });

  test("hover o foco en una tarjeta resalta su punto; «Ver en el mapa» abre su tarjeta en el mapa", async ({
    page,
  }) => {
    await mockNews(page, { count: 6 });
    const map = await openPage(page);

    const card = feedCards(page).nth(2);
    const id = await card.getAttribute("data-news-id");
    await card.getByRole("link").focus();
    await expect(map).toHaveAttribute("data-highlight-news", id!);

    await card.getByRole("button", { name: /Ver en el mapa/ }).click();
    const popup = page.locator(".news-popup");
    await expect(popup).toBeVisible({ timeout: 5_000 });
    await expect(popup.getByRole("heading")).toHaveText("Noticia de prueba 3");
    await expect(map).toHaveAttribute("data-open-news", id!);
  });

  test("elegir un departamento filtra la lista y el chip quita el filtro", async ({ page }) => {
    await mockNews(page, { count: 4 });
    await openPage(page);

    await setSheet(page, "peek");
    await page
      .getByRole("navigation", { name: "Departamentos" })
      .getByRole("button", { name: /^Ahuachapán/ })
      // Keyboard: in development the Next.js badge covers the bottom-left corner.
      .press("Enter");
    await setSheet(page, "half");
    await expect(page.getByText("No hay noticias ubicadas en Ahuachapán")).toBeVisible();

    await page.getByRole("button", { name: /Ahuachapán.*quitar el filtro/ }).click();
    await expect(feedCards(page)).toHaveCount(4);
    await expect(page.getByText("Todo el país", { exact: true })).toBeVisible();
  });

  test("el teletipo muestra las noticias de los últimos 30 min y se oculta si no hay", async ({
    page,
  }) => {
    await mockNews(page, { count: 3, minutesAgo: 5 });
    await openPage(page);
    const ticker = page.getByRole("region", { name: "Última hora" });
    await expect(ticker).toBeVisible();
    await expect(ticker.getByRole("link")).toHaveCount(3); // the copy is aria-hidden

    await page.unrouteAll();
    await mockNews(page, { count: 3, minutesAgo: 90 });
    await page.reload();
    await expect(page.getByTestId("salvador-map")).toHaveAttribute("data-ready", "true", {
      timeout: 20_000,
    });
    await expect(page.getByTestId("breaking-ticker")).toHaveCount(0);
  });

  test("se recorre con teclado: pestañas, tarjetas y «Ver en el mapa»", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Teclado físico en escritorio");
    await mockNews(page, { count: 3, national: 1 });
    await openPage(page);

    const mapTab = page.getByRole("tab", { name: "En el mapa" });
    await mapTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Nacional" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Nacional" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("ArrowLeft");
    await expect(mapTab).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("Tab");
    await expect(feedCards(page).first().getByRole("link")).toBeFocused();
    await page.keyboard.press("Tab");
    const show = feedCards(page)
      .first()
      .getByRole("button", { name: /Ver en el mapa/ });
    await expect(show).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator(".news-popup")).toBeVisible({ timeout: 5_000 });
  });

  test("en el móvil el feed es un panel con tres alturas", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "Solo móvil");
    await mockNews(page, { count: 3 });
    await page.goto("/");
    await expect(page.getByTestId("salvador-map")).toHaveAttribute("data-ready", "true", {
      timeout: 20_000,
    });
    const sheet = page.locator("[data-sheet]");
    const handle = page.locator("[data-sheet-handle]");
    await expect(sheet).toHaveAttribute("data-sheet", "peek");
    await handle.click();
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    await handle.click();
    await expect(sheet).toHaveAttribute("data-sheet", "full");
    await handle.click();
    await expect(sheet).toHaveAttribute("data-sheet", "peek");

    // Dragging up from the handle opens it too (once the closing animation is over).
    await page.waitForTimeout(500);
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y - 500, { steps: 8 });
    await page.mouse.up();
    await expect(sheet).not.toHaveAttribute("data-sheet", "peek");
  });
});

test.describe("Feed en tiempo real contra la base (solo local)", () => {
  test.skip(
    !!process.env.CI || !existsSync(".env.local"),
    "Necesita .env.local: inserta noticias [DEMO] y las borra al terminar",
  );

  test("una noticia nueva aparece arriba del feed, en el mapa y en el teletipo", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "Una sola inserción basta");
    process.loadEnvFile(".env.local");
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });
    const hash = `e2efeed${Date.now().toString(16)}`.padEnd(64, "0");
    try {
      await page.goto("/");
      await expect(page.getByRole("status").first()).toHaveText("En vivo", { timeout: 15_000 });
      const [source] = await sql`SELECT id FROM sources WHERE name = 'Diario Demo' LIMIT 1`;
      test.skip(!source, "Faltan las fuentes [DEMO]: ejecuta pnpm db:seed");

      await sql`
        INSERT INTO news (source_id, url, url_hash, title, category, published_at,
          department_code, municipality_code, district_code, geo_level, geo_confidence, geo_method, geom)
        VALUES (${source.id}, 'https://demo.invalid/e2e-feed', ${hash}, '[DEMO] Prueba E2E del feed',
          'clima', now(), 'SLV.009', 'SLV.009.003', 'SLV.009.003.001', 'distrito', 0.9, 'gazetteer',
          extensions.ST_SetSRID(extensions.ST_MakePoint(-88.35, 13.5), 4326))`;
      await expect(page.locator("#feed-list article").first()).toContainText(
        "[DEMO] Prueba E2E del feed",
        { timeout: 5_000 },
      );
      await expect(page.getByRole("region", { name: "Última hora" })).toContainText(
        "[DEMO] Prueba E2E del feed",
      );
    } finally {
      await sql`DELETE FROM news WHERE url_hash = ${hash}`;
      await sql.end();
    }
  });
});
