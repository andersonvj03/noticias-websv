import { mockNews } from "./news-fixtures";
import { expect, test, type Page } from "@playwright/test";

const zoomOf = async (page: Page) =>
  Number(await page.getByTestId("salvador-map").getAttribute("data-zoom"));

async function openMap(page: Page) {
  await page.goto("/");
  const map = page.getByTestId("salvador-map");
  await expect(map).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await expect(map).toHaveAttribute("data-zoom", /\d/);
  return map;
}

// No database in CI: serve an empty news window.
test.beforeEach(({ page }) => mockNews(page, { count: 0 }));

test.describe("Mapa de El Salvador", () => {
  test("dibuja el mapa sin errores y lista los 14 departamentos", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await openMap(page);
    const list = page.getByRole("navigation", { name: "Departamentos" });
    await expect(list.getByRole("button")).toHaveCount(14);
    await expect(page.getByText("Todo el país", { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("elegir San Salvador hace zoom y lo anuncia; el botón restablece la vista", async ({
    page,
  }) => {
    await openMap(page);
    const initialZoom = await zoomOf(page);

    const municipalities = page.waitForRequest((r) => r.url().endsWith("/geo/municipios.json"));
    const button = page
      .getByRole("navigation", { name: "Departamentos" })
      .getByRole("button", { name: "San Salvador" });
    await button.click();

    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Seleccionado:")).toBeAttached();
    await expect(page.locator("[aria-live=polite]")).toContainText("San Salvador");
    await expect.poll(() => zoomOf(page), { timeout: 10_000 }).toBeGreaterThan(initialZoom + 1);
    // San Salvador is small: the zoom crosses level 9, so municipios load on demand.
    await municipalities;

    await page.getByRole("button", { name: "Ver todo el país" }).click();
    await expect(page.locator("[aria-live=polite]")).toContainText("Todo el país");
    await expect.poll(() => zoomOf(page), { timeout: 10_000 }).toBeCloseTo(initialZoom, 0);
    await expect(button).toHaveAttribute("aria-pressed", "false");
  });

  test("la lista de departamentos funciona con el teclado", async ({ page }) => {
    await openMap(page);
    const button = page
      .getByRole("navigation", { name: "Departamentos" })
      .getByRole("button", { name: "La Unión" });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[aria-live=polite]")).toContainText("La Unión");
  });

  test("a 360 px el mapa ocupa la pantalla sin scroll horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const map = await openMap(page);
    const box = await map.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(350);
    expect(box?.height).toBeGreaterThan(400);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });

  test("no carga distritos en la vista inicial", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/geo/")) requested.push(new URL(r.url()).pathname);
    });
    await openMap(page);
    expect(requested).toEqual(["/geo/departamentos.json"]);
  });
});
