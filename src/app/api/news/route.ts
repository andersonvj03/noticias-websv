import type { NextRequest } from "next/server";
import { listNews, listNewsGeoJSON } from "@/db/queries/news";
import { parseNewsQuery } from "@/lib/validation/news-query";

/** Shared by everyone and refreshed often: the CDN keeps it 30 s and serves stale for 60 s more. */
const CACHE_PUBLIC = "public, s-maxage=30, stale-while-revalidate=60";
const NO_STORE = "no-store";

/** GET /api/news — read-only news API. Contract: docs/api.md. */
export async function GET(request: NextRequest) {
  const parsed = parseNewsQuery(request.nextUrl.searchParams);
  if (!parsed.ok) {
    return Response.json(
      { error: parsed.error },
      { status: 400, headers: { "Cache-Control": NO_STORE } },
    );
  }

  const { query } = parsed;
  try {
    if (query.format === "geojson") {
      const collection = await listNewsGeoJSON(query);
      return new Response(JSON.stringify(collection), {
        headers: { "Content-Type": "application/geo+json", "Cache-Control": CACHE_PUBLIC },
      });
    }
    const page = await listNews(query);
    return Response.json(page, { headers: { "Cache-Control": CACHE_PUBLIC } });
  } catch (error) {
    console.error("[api/news]", error);
    return Response.json(
      { error: "No se pudieron cargar las noticias. Inténtalo de nuevo en unos segundos." },
      { status: 500, headers: { "Cache-Control": NO_STORE } },
    );
  }
}
