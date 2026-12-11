import type { Page } from "@playwright/test";

const CATEGORIES = ["seguridad", "politica", "economia", "clima", "transito", "sucesos", "otros"];
/** Land of El Salvador, roughly: points generated here fall inside the country. */
const LAND = { west: -89.9, east: -87.9, south: 13.35, north: 14.2 };

export interface FixtureOptions {
  count: number;
  /** Fixed position for every feature (default: spread over the country). */
  at?: [number, number];
  minutesAgo?: number;
}

/** Deterministic GeoJSON in the shape of `GET /api/news?format=geojson`. */
export function newsCollection({ count, at, minutesAgo = 45 }: FixtureOptions) {
  const now = Date.now();
  const features = Array.from({ length: count }, (_, i) => {
    const a = ((i * 7919) % 1000) / 1000;
    const b = ((i * 104_729) % 1000) / 1000;
    const point = at ?? [
      LAND.west + a * (LAND.east - LAND.west),
      LAND.south + b * (LAND.north - LAND.south),
    ];
    return {
      type: "Feature",
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      geometry: { type: "Point", coordinates: point },
      properties: {
        title: `Noticia de prueba ${i + 1}`,
        url: `https://example.com/noticia-${i + 1}`,
        category: CATEGORIES[i % CATEGORIES.length],
        publishedAt: new Date(now - (minutesAgo + (i % 600)) * 60_000).toISOString(),
        sourceName: "Medio de Prueba",
        geoLevel: "departamento",
        departmentCode: "SLV.010",
        municipalityCode: null,
        districtCode: null,
      },
    };
  });
  return { type: "FeatureCollection", features };
}

/** Serves fixed news to the page instead of the real API (CI has no database). */
export async function mockNews(page: Page, options: FixtureOptions) {
  const body = JSON.stringify(newsCollection(options));
  await page.route("**/api/news?*", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body }),
  );
}
