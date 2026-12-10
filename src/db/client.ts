import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

function createDb() {
  const { DATABASE_URL } = getServerEnv();
  // Supabase transaction pooler (port 6543) does not support prepared statements.
  const client = postgres(DATABASE_URL, { prepare: false, max: 1 });
  return drizzle(client, { schema });
}

export type Db = ReturnType<typeof createDb>;

const globalForDb = globalThis as unknown as { db?: Db };

/** Lazily created so builds and pages that don't touch the DB never need DATABASE_URL. */
export function getDb(): Db {
  globalForDb.db ??= createDb();
  return globalForDb.db;
}
