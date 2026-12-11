import type { Page } from "@playwright/test";

const CATEGORIES = ["seguridad", "politica", "economia", "clima", "transito", "sucesos", "otros"];
/** Land of El Salvador, roughly: points generated here fall inside the country. */
const LAND = { west: -89.9, east: -87.9, south: 13.35, north: 14.2 };

export interface FixtureOptions {
  /** News with a point on the map (department SLV.010, San Salvador). */
  count: number;
  /** National news (no point) for the "Nacional" tab. */
  national?: number;
  /** Fixed position for every located item (default: spread over the country). */
  at?: [number, number];
  /** Age of the newest item; the rest are older by one minute each. */
  minutesAgo?: number;
}

interface Item {
  id: string;
  title: string;
  summary: null;
  url: string;
  imageUrl: null;
  category: string;
  publishedAt: string;
  detectedAt: string;
  source: { id: string; name: string };
  geo: {
    level: string;
    confidence: number;
    departmentCode: string | null;
    municipalityCode: null;
    districtCode: null;
    point: [number, number] | null;
  };
}

/** Deterministic news, as `GET /api/news` (format=json) items. */
export function newsItems({ count, national = 0, at, minutesAgo = 45 }: FixtureOptions): Item[] {
  const now = Date.now();
  const make = (i: number, located: boolean): Item => {
    const a = ((i * 7919) % 1000) / 1000;
    const b = ((i * 104_729) % 1000) / 1000;
    const point: [number, number] = at ?? [
      LAND.west + a * (LAND.east - LAND.west),
      LAND.south + b * (LAND.north - LAND.south),
    ];
    const n = located ? i : 10_000 + i;
    const publishedAt = new Date(now - (minutesAgo + i) * 60_000).toISOString();
    return {
      id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      title: located ? `Noticia de prueba ${i + 1}` : `Noticia nacional ${i + 1}`,
      summary: null,
      url: `https://example.com/noticia-${n}`,
      imageUrl: null,
      category: CATEGORIES[i % CATEGORIES.length],
      publishedAt,
      detectedAt: publishedAt,
      source: { id: "00000000-0000-4000-8000-000000000999", name: "Medio de Prueba" },
      geo: located
        ? {
            level: "departamento",
            confidence: 1,
            departmentCode: "SLV.010",
            municipalityCode: null,
            districtCode: null,
            point,
          }
        : {
            level: "nacional",
            confidence: 0,
            departmentCode: null,
            municipalityCode: null,
            districtCode: null,
            point: null,
          },
    };
  };
  return [
    ...Array.from({ length: count }, (_, i) => make(i, true)),
    ...Array.from({ length: national }, (_, i) => make(i, false)),
  ].sort((x, y) => y.publishedAt.localeCompare(x.publishedAt));
}

/** The same news as `GET /api/news?format=geojson` (located only). */
export function newsCollection(options: FixtureOptions) {
  const features = newsItems(options)
    .filter((i) => i.geo.point)
    .map((i) => ({
      type: "Feature",
      id: i.id,
      geometry: { type: "Point", coordinates: i.geo.point },
      properties: {
        title: i.title,
        url: i.url,
        category: i.category,
        publishedAt: i.publishedAt,
        sourceName: i.source.name,
        geoLevel: i.geo.level,
        departmentCode: i.geo.departmentCode,
        municipalityCode: null,
        districtCode: null,
      },
    }));
  return { type: "FeatureCollection", features };
}

/**
 * Serves fixed news to the page instead of the real API (CI has no database). Honors the
 * parameters the UI uses: format, scope, department, since and limit (one page, no cursor).
 */
export async function mockNews(page: Page, options: FixtureOptions) {
  const items = newsItems(options);
  const geojson = JSON.stringify(newsCollection(options));
  await page.route("**/api/news?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get("format") === "geojson") {
      return route.fulfill({ status: 200, contentType: "application/json", body: geojson });
    }
    const scope = params.get("scope") ?? "all";
    const department = params.get("department");
    const since = params.get("since");
    const limit = Number(params.get("limit") ?? 50);
    const selected = items
      .filter((i) => scope === "all" || (scope === "map") === (i.geo.point !== null))
      .filter((i) => !department || i.geo.departmentCode === department)
      .filter((i) => !since || i.publishedAt >= new Date(since).toISOString())
      .slice(0, limit);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: selected, nextCursor: null }),
    });
  });
}

/**
 * Locally the first feed page is rendered on the server from the real database; switching
 * tabs makes the client load it again, through the mock.
 */
export async function reloadFeedFromMock(page: Page) {
  await page.getByRole("tab", { name: "Nacional" }).click();
  await page.getByRole("tab", { name: "En el mapa" }).click();
}

/** On phones the filters fold into a "Filtros" button: open them first. */
export async function openFilters(page: Page) {
  const toggle = page.getByRole("button", { name: /^Filtros/ });
  if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) !== "true") {
    await toggle.click();
  }
}

/** Picks a department in the combobox, by keyboard (type, Enter). */
export async function chooseDepartment(page: Page, name: string) {
  await openFilters(page);
  const combo = page.getByRole("combobox", { name: "Departamento" });
  await combo.click();
  await combo.fill(name);
  await combo.press("Enter");
}
