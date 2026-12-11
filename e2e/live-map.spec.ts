import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { mockNews, openFilters } from "./news-fixtures";

/** Middle of the country (Cuscatlán): on land and away from the department list. */
const CENTER: [number, number] = [-88.95, 13.85];

/** Center of the pixels close to `rgb` in a PNG, decoded by the browser itself. */
async function findColor(page: Page, png: Buffer, rgb: [number, number, number]) {
  return page.evaluate(
    async ({ src, rgb }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, img.width, img.height);
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        const d =
          Math.abs(data[i] - rgb[0]) +
          Math.abs(data[i + 1] - rgb[1]) +
          Math.abs(data[i + 2] - rgb[2]);
        if (d < 30) {
          const p = i / 4;
          sx += p % img.width;
          sy += Math.floor(p / img.width);
          n += 1;
        }
      }
      return n ? { x: sx / n, y: sy / n } : null;
    },
    { src: `data:image/png;base64,${png.toString("base64")}`, rgb },
  );
}

async function openMap(page: Page) {
  await page.goto("/");
  const map = page.getByTestId("salvador-map");
  await expect(map).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  return map;
}

test.describe("Noticias en el mapa (spec 006)", () => {
  test("dibuja las noticias de 24 h agrupadas; un clic en la burbuja acerca sin seleccionar el departamento", async ({
    page,
  }) => {
    await mockNews(page, { count: 40 });
    const map = await openMap(page);
    await expect(map).toHaveAttribute("data-news-count", "40");

    const bubbles = page.locator("[data-cluster]");
    await expect(bubbles.first()).toBeVisible();
    const before = Number(await map.getAttribute("data-zoom"));
    await bubbles.first().click();
    await expect
      .poll(async () => Number(await map.getAttribute("data-zoom")), { timeout: 5_000 })
      .toBeGreaterThan(before);
    await expect(page.getByTestId("selected-area")).toHaveText("Todo el país");
  });

  test("cada departamento muestra su contador del día en el selector", async ({ page }) => {
    await mockNews(page, { count: 12 });
    await openMap(page);
    await openFilters(page);
    await page.getByRole("combobox", { name: "Departamento" }).click();
    await expect(page.getByRole("option", { name: /^San Salvador/ })).toHaveAccessibleName(
      "San Salvador 12 noticias",
    );
  });

  test("al tocar un punto abre la tarjeta con el enlace al medio", async ({ page }) => {
    await mockNews(page, { count: 1, at: CENTER, minutesAgo: 12 });
    const map = await openMap(page);
    await expect(map).toHaveAttribute("data-news-count", "1");

    // The point is drawn in WebGL: find it by its category color on a screenshot.
    const box = (await map.boundingBox())!;
    // Only the part of the map above the department list (and the phone's bottom sheet).
    const clip = { x: box.x, y: box.y, width: box.width, height: box.height * 0.6 };
    const spot = await findColor(
      page,
      await page.screenshot({ clip, scale: "css" }),
      [0xe5, 0x48, 0x4d],
    );
    expect(spot, "punto rojo (seguridad) en el mapa").not.toBeNull();
    await page.mouse.click(box.x + spot!.x, box.y + spot!.y);
    const popup = page.locator(".news-popup");
    await expect(popup).toBeVisible();
    await expect(popup.getByRole("heading")).toHaveText("Noticia de prueba 1");
    await expect(popup).toContainText(/hace 12 min · \d{2}:\d{2}/);
    await expect(popup).toContainText("Nuevo");
    const link = popup.getByRole("link", { name: /Leer en Medio de Prueba/ });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
  });
});

test.describe("Tiempo real contra la base (solo local)", () => {
  test.skip(
    !!process.env.CI || !existsSync(".env.local"),
    "Necesita .env.local: inserta una noticia [DEMO] y la borra al terminar",
  );

  test("una noticia insertada aparece en ≤ 5 s sin recargar", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Una sola inserción basta");
    process.loadEnvFile(".env.local");
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });
    const hash = `e2e${Date.now().toString(16)}`.padEnd(64, "0");
    try {
      const map = await openMap(page);
      await expect(page.getByRole("status").first()).toHaveText("En vivo", { timeout: 15_000 });
      const before = Number(await map.getAttribute("data-news-count"));
      const [source] = await sql`SELECT id FROM sources WHERE name = 'Diario Demo' LIMIT 1`;
      test.skip(!source, "Faltan las fuentes [DEMO]: ejecuta pnpm db:seed");

      await sql`
        INSERT INTO news (source_id, url, url_hash, title, category, published_at,
          department_code, municipality_code, district_code, geo_level, geo_confidence, geo_method, geom)
        VALUES (${source.id}, 'https://demo.invalid/e2e-live', ${hash}, '[DEMO] Prueba E2E en vivo',
          'sucesos', now(), 'SLV.009', 'SLV.009.003', 'SLV.009.003.001', 'distrito', 0.9, 'gazetteer',
          extensions.ST_SetSRID(extensions.ST_MakePoint(-88.35, 13.5), 4326))`;
      await expect
        .poll(async () => Number(await map.getAttribute("data-news-count")), { timeout: 5_000 })
        .toBe(before + 1);
    } finally {
      await sql`DELETE FROM news WHERE url_hash = ${hash}`;
      await sql.end();
    }
  });
});
