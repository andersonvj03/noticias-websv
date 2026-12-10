/**
 * Geolocates news stored before feature 005 (geo_method IS NULL) with the rules.
 * Demo items ([DEMO], already located by the seed) are left alone.
 *
 *   pnpm geo:backfill            → apply
 *   pnpm geo:backfill --dry-run  → only show what would change
 */
import { and, eq, isNull, notLike } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { news } from "../src/db/schema";
import { getGeolocator } from "../src/geo/geolocate";
import { locateNews } from "../src/geo/locate";
import { getServerEnv } from "../src/lib/env";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const env = getServerEnv();
  const client = postgres(env.DATABASE_URL_DIRECT ?? env.DATABASE_URL, { max: 1, prepare: false });
  const db = drizzle(client, { schema });
  try {
    const pending = await db
      .select({ id: news.id, title: news.title, summary: news.summary, urlHash: news.urlHash })
      .from(news)
      .where(and(isNull(news.geoMethod), notLike(news.title, "[DEMO]%")));

    const geolocate = getGeolocator();
    let located = 0;
    await db.transaction(async (tx) => {
      for (const item of pending) {
        const fields = await locateNews(item, geolocate);
        if (fields.geoLevel !== "nacional") {
          located += 1;
          console.log(
            `  ${fields.geoLevel} ${fields.districtCode ?? fields.municipalityCode ?? fields.departmentCode} — ${item.title}`,
          );
        }
        if (!dryRun) await tx.update(news).set(fields).where(eq(news.id, item.id));
      }
    });
    console.log(
      `${dryRun ? "(simulación) " : "✓ "}${pending.length} noticias revisadas: ${located} en el mapa, ${pending.length - located} nacionales`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error("✗ geo:backfill —", error instanceof Error ? error.message : error);
  process.exit(1);
});
