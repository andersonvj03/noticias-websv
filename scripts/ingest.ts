// Runs one ingestion locally against the database in .env.local — spec/features/004-ingesta-noticias/plan.md
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { aiBudgetFor } from "../src/ingest/ai";
import { runIngest } from "../src/ingest/run";
import { getServerEnv } from "../src/lib/env";

async function main() {
  const env = getServerEnv();
  const client = postgres(env.DATABASE_URL, { prepare: false, max: 4 });
  try {
    const db = drizzle(client, { schema });
    const report = await runIngest({ db, ai: await aiBudgetFor(db, env, new Date()) });
    console.table(
      report.sources.map((s) => ({
        medio: s.name,
        estado: s.status,
        items: s.items,
        nuevas: s.inserted,
        duplicadas: s.duplicates,
        descartadas: s.skipped,
        ms: s.durationMs,
        error: s.error ?? "",
      })),
    );
    const { inserted, duplicates, errors } = report.totals;
    console.log(
      `✓ Ingesta en ${(report.durationMs / 1000).toFixed(1)} s — ${inserted} nuevas, ${duplicates} duplicadas, ${errors} fuentes con error`,
    );
    if (errors === report.sources.length) process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error("✗ ingest —", error instanceof Error ? error.message : error);
  process.exit(1);
});
