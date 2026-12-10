import type { PgDatabase } from "drizzle-orm/pg-core";
import type { PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import type * as schema from "./schema";

/**
 * The Drizzle database or an open transaction on it. Code that writes or reads receives
 * one of these instead of importing the client, so scripts and tests can pass their own
 * (tests run inside a transaction and roll it back).
 */
export type Queryable = PgDatabase<PostgresJsQueryResultHKT, typeof schema>;
