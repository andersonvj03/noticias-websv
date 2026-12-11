// @vitest-environment node
/**
 * Two ingestions in a row against the real database must not duplicate rows. Runs inside a
 * transaction that is rolled back; skipped when no database is configured (CI).
 */
import { readFileSync } from "node:fs";
import { eq, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import * as schema from "../db/schema";
import { news, sources } from "../db/schema";
import type { FetchLike } from "./fetch";
import { runIngest } from "./run";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No local env file (CI): the suite is skipped below.
}
const { getServerEnv } = await import("../lib/env");
const env = process.env.DATABASE_URL ? getServerEnv() : null;
const client = env
  ? postgres(env.DATABASE_URL_DIRECT ?? env.DATABASE_URL, { max: 1, prepare: false })
  : null;
const db = client ? drizzle(client, { schema }) : null;

afterAll(async () => {
  await client?.end();
});

class Rollback extends Error {}

const feed = readFileSync("src/ingest/__fixtures__/wordpress.xml", "utf8");
const fetchImpl: FetchLike = async (url) =>
  url.endsWith("/robots.txt") ? new Response("", { status: 404 }) : new Response(feed);

const catalog = [
  {
    slug: "test-diario-ficticio",
    name: "Diario Ficticio (test)",
    feedUrl: "https://diario.example/feed/",
    homepage: "https://diario.example",
    active: true,
    robots: "-",
    terms: "-",
  },
];

// Two full runs against the remote Supabase database: well above Vitest's 5 s default.
describe.skipIf(!db)("ingesta contra la base de datos", { timeout: 20_000 }, () => {
  it("dos ejecuciones seguidas no duplican filas y la segunda las cuenta como duplicadas", async () => {
    try {
      await db!.transaction(async (tx) => {
        const now = () => new Date("2026-12-10T23:00:00Z");
        const first = await runIngest({ db: tx, fetchImpl, now, catalog });
        const second = await runIngest({ db: tx, fetchImpl, now, catalog });

        expect(first.sources[0]).toMatchObject({ status: "ok", items: 2, inserted: 2 });
        expect(second.sources[0]).toMatchObject({
          status: "ok",
          items: 2,
          inserted: 0,
          duplicates: 2,
        });

        const rows = await tx
          .select({
            title: news.title,
            geoLevel: news.geoLevel,
            geoMethod: news.geoMethod,
            code: news.districtCode,
            department: news.departmentCode,
          })
          .from(news)
          .where(like(news.url, "https://diario.example/%"));
        expect(rows).toHaveLength(2);
        // Geolocated on the way in (feature 005): "en San Miguel" → department, Suchitoto → district.
        expect(rows.every((r) => r.geoMethod === "gazetteer")).toBe(true);
        const byLevel = Object.fromEntries(rows.map((r) => [r.geoLevel, r.department]));
        expect(byLevel).toEqual({ departamento: "SLV.009", distrito: "SLV.004" });

        const [state] = await tx
          .select({ lastError: sources.lastError, lastSuccessAt: sources.lastSuccessAt })
          .from(sources)
          .where(eq(sources.slug, "test-diario-ficticio"));
        expect(state.lastError).toBeNull();
        expect(state.lastSuccessAt).not.toBeNull();
        throw new Rollback();
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
  });
});
