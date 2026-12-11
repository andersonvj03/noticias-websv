import { chooseDepartment, mockNews, openFilters } from "./news-fixtures";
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
  test("dibuja el mapa sin errores y ofrece los 14 departamentos", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await openMap(page);
    await openFilters(page);
    await page.getByRole("combobox", { name: "Departamento" }).click();
    // "Todo el país" plus the 14 departments.
    await expect(
      page.getByRole("listbox", { name: "Departamentos" }).getByRole("option"),
    ).toHaveCount(15);
    await expect(page.getByTestId("selected-area")).toHaveText("Todo el país");
    expect(errors).toEqual([]);
  });

  test("elegir San Salvador hace zoom y lo anuncia; el botón restablece la vista", async ({
    page,
  }) => {
    await openMap(page);
    const initialZoom = await zoomOf(page);

    const municipalities = page.waitForRequest((r) => r.url().endsWith("/geo/municipios.json"));
    await chooseDepartment(page, "San Salvador");

    const combo = page.getByRole("combobox", { name: "Departamento" });
    await expect(combo).toHaveValue("San Salvador");
    await expect(page.getByTestId("selected-area")).toContainText("San Salvador");
    await expect.poll(() => zoomOf(page), { timeout: 10_000 }).toBeGreaterThan(initialZoom + 1);
    // San Salvador is small: the zoom crosses level 9, so municipios load on demand.
    await municipalities;

    await page.getByRole("button", { name: "Ver todo el país" }).click();
    await expect(page.getByTestId("selected-area")).toContainText("Todo el país");
    await expect.poll(() => zoomOf(page), { timeout: 10_000 }).toBeCloseTo(initialZoom, 0);
    await expect(combo).toHaveValue("");
  });

  test("el selector de departamento funciona con el teclado (patrón combobox)", async ({
    page,
  }) => {
    await openMap(page);
    await openFilters(page);
    const combo = page.getByRole("combobox", { name: "Departamento" });
    await combo.focus();
    await page.keyboard.press("ArrowDown");
    await expect(combo).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.type("la u");
    await expect(page.getByRole("option")).toHaveText(["Todo el país", /La Unión/]);
    await expect(combo).toHaveAttribute("aria-activedescendant", /SLV\.007/);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("selected-area")).toContainText("La Unión");
    await expect(combo).toHaveAttribute("aria-expanded", "false");
  });

  test("a 360 px el mapa ocupa la pantalla sin scroll horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const map = await openMap(page);
    const box = await map.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(350);
    // Filters above, timeline and the peeking feed below: the map keeps most of the screen.
    expect(box?.height).toBeGreaterThan(300);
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
