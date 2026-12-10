import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { ConfigError } from "@/lib/errors";
import * as schema from "./schema";

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new ConfigError("DATABASE_URL no está definida. Revisa .env.example.");

  // Supabase transaction pooler (port 6543) does not support prepared statements.
  const client = postgres(url, { prepare: false, max: 1 });
  return drizzle(client, { schema });
}

type Db = ReturnType<typeof createDb>;

const globalForDb = globalThis as unknown as { db?: Db };

/** Lazily created so builds and pages that don't touch the DB never need DATABASE_URL. */
export function getDb(): Db {
  globalForDb.db ??= createDb();
  return globalForDb.db;
}
