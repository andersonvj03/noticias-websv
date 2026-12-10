/**
 * Demo data for development — spec/features/003-modelo-datos-api/plan.md
 *
 *   pnpm db:seed           → replaces the demo data with ~40 fresh [DEMO] news items
 *   pnpm db:seed --clear   → deletes all demo data and inserts nothing
 *
 * Demo rows are easy to find and remove: titles start with "[DEMO]" and every URL uses
 * the reserved `.invalid` domain. The outlets are fictitious on purpose.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import { like } from "drizzle-orm";
import postgres from "postgres";
import { CATEGORIES, type CategorySlug } from "../src/lib/categories";
import { getServerEnv } from "../src/lib/env";
import { news, sources, type NewNews } from "../src/db/schema";
import type { AreaCollection, AreaProperties } from "../src/types/geo";

const DEMO_HOST = "demo.invalid";
const DEMO_SOURCES = [
  { slug: "diario-demo", name: "Diario Demo" },
  { slug: "noticiero-prueba", name: "Noticiero de Prueba" },
  { slug: "radio-ejemplo", name: "Radio Ejemplo" },
];

const HEADLINES: Record<CategorySlug, string> = {
  seguridad: "Refuerzan patrullajes en",
  politica: "Concejo municipal aprueba nuevo presupuesto en",
  economia: "Abre feria de emprendedores en",
  clima: "Pronostican lluvias por la tarde en",
  transito: "Cierre parcial de carril por obras en",
  salud: "Jornada de vacunación gratuita en",
  educacion: "Inauguran aulas renovadas en",
  deportes: "Torneo juvenil reúne a 12 equipos en",
  cultura: "Festival de música tradicional en",
  sucesos: "Bomberos controlan incendio de maleza en",
  otros: "Vecinos organizan limpieza comunitaria en",
};

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Small deterministic offset (≈ ±800 m) so items in the same area don't stack. */
function jitter(hash: string, [lng, lat]: [number, number]): { x: number; y: number } {
  const a = parseInt(hash.slice(0, 4), 16) / 0xffff - 0.5;
  const b = parseInt(hash.slice(4, 8), 16) / 0xffff - 0.5;
  return { x: lng + a * 0.015, y: lat + b * 0.015 };
}

function readAreas(file: string): AreaProperties[] {
  const data = JSON.parse(readFileSync(`public/geo/${file}.json`, "utf8")) as AreaCollection;
  return data.features.map((f) => f.properties);
}

function buildNews(sourceIds: string[], now: Date): NewNews[] {
  const departments = readAreas("departamentos");
  const municipalities = readAreas("municipios");
  const districts = readAreas("distritos");
  const rows: NewNews[] = [];
  let n = 0;

  const add = (area: AreaProperties | null, level: NewNews["geoLevel"]) => {
    const category = CATEGORIES[n % CATEGORIES.length].slug;
    const source = DEMO_SOURCES[n % DEMO_SOURCES.length];
    const url = `https://${DEMO_HOST}/${source.slug}/noticia-${n + 1}`;
    const urlHash = sha256(url);
    // Spread over the last 23 h; every 10th item is older than 24 h to exercise the default filter.
    const hoursAgo = n % 10 === 9 ? 30 + (n % 5) : (n * 37) % 23;
    const publishedAt = new Date(now.getTime() - hoursAgo * 3_600_000 - n * 60_000);
    const place = area?.name ?? "todo el país";
    const department = area ? departments.find((d) => d.code === area.departmentCode) : null;

    rows.push({
      sourceId: sourceIds[n % sourceIds.length],
      url,
      urlHash,
      title: `[DEMO] ${HEADLINES[category]} ${place}`,
      summary: `Noticia ficticia para desarrollo${department ? ` (${department.name})` : ""}. No corresponde a ningún hecho real.`,
      category,
      publishedAt,
      departmentCode: area?.departmentCode ?? null,
      municipalityCode:
        level === "distrito" ? area!.parentCode : level === "municipio" ? area!.code : null,
      districtCode: level === "distrito" ? area!.code : null,
      geom: area ? jitter(urlHash, area.label) : null,
      geoLevel: level,
      geoConfidence: area ? 0.9 : 0,
      geoMethod: area ? "manual" : null,
    });
    n += 1;
  };

  for (const department of departments) {
    add(department, "departamento");
    const municipality = municipalities.find((m) => m.parentCode === department.code)!;
    add(municipality, "municipio");
    add(
      districts.find((d) => d.parentCode === municipality.code)!,
      "distrito",
    );
  }
  // National items (no point on the map) up to 46 in total: 14 × 3 + 4.
  while (n < 46) add(null, "nacional");
  return rows;
}

async function main() {
  const clearOnly = process.argv.includes("--clear");
  const env = getServerEnv();
  const client = postgres(env.DATABASE_URL_DIRECT ?? env.DATABASE_URL, { max: 1, prepare: false });
  const db = drizzle(client);

  try {
    await db.transaction(async (tx) => {
      // Removing the demo sources cascades to their news.
      const removed = await tx
        .delete(sources)
        .where(like(sources.feedUrl, `https://${DEMO_HOST}/%`))
        .returning({ id: sources.id });
      const orphanNews = await tx
        .delete(news)
        .where(like(news.url, `https://${DEMO_HOST}/%`))
        .returning({ id: news.id });
      console.log(
        `✓ Borradas ${removed.length} fuentes demo y ${orphanNews.length} noticias demo sueltas`,
      );
      if (clearOnly) return;

      const inserted = await tx
        .insert(sources)
        .values(
          DEMO_SOURCES.map((s) => ({
            name: s.name,
            feedUrl: `https://${DEMO_HOST}/${s.slug}/rss`,
            homepage: `https://${DEMO_HOST}/${s.slug}`,
          })),
        )
        .returning({ id: sources.id });
      const rows = buildNews(
        inserted.map((s) => s.id),
        new Date(),
      );
      await tx.insert(news).values(rows);
      const located = rows.filter((r) => r.geom).length;
      console.log(
        `✓ Insertadas ${inserted.length} fuentes demo y ${rows.length} noticias [DEMO] (${located} en el mapa, ${rows.length - located} nacionales)`,
      );
    });
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error("✗ db:seed —", error instanceof Error ? error.message : error);
  process.exit(1);
});
