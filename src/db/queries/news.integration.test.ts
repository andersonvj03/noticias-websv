// @vitest-environment node
/**
 * Integration tests against the real database (Supabase). Every test runs inside a
 * transaction that is rolled back, so nothing is left behind. They are skipped when no
 * database is configured (CI has none): run them locally with `pnpm test`.
 */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it, vi } from "vitest";
import type { NewsQuery } from "@/lib/validation/news-query";
import * as schema from "../schema";
import { news, sources, type NewNews } from "../schema";

vi.mock("server-only", () => ({}));
const { listNews } = await import("./news");

try {
  process.loadEnvFile(".env.local");
} catch {
  // No local env file (CI): the suite is skipped below.
}
const { getServerEnv } = await import("@/lib/env");
const env = process.env.DATABASE_URL ? getServerEnv() : null;
const client = env
  ? postgres(env.DATABASE_URL_DIRECT ?? env.DATABASE_URL, { max: 1, prepare: false })
  : null;
// Same shape as the app client (with schema), so transactions fit `listNews`.
const db = client ? drizzle(client, { schema }) : null;

afterAll(async () => {
  await client?.end();
});

type Tx = Parameters<Parameters<NonNullable<typeof db>["transaction"]>[0]>[0];
class Rollback extends Error {}

/** Runs `fn` in a transaction and always rolls it back. */
async function inRollback(fn: (tx: Tx) => Promise<void>) {
  try {
    await db!.transaction(async (tx) => {
      await fn(tx);
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
}

/** Postgres error code of a failed query (drizzle wraps the driver error in `cause`). */
async function pgErrorCode(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    return e.cause?.code ?? e.code;
  }
  return undefined;
}

async function createSource(tx: Tx) {
  const [source] = await tx
    .insert(sources)
    .values({
      name: "Fuente de test",
      feedUrl: `https://test.invalid/${randomUUID()}/rss`,
      homepage: "https://test.invalid",
    })
    .returning({ id: sources.id });
  return source.id;
}

function item(sourceId: string, overrides: Partial<NewNews> = {}): NewNews {
  const url = `https://test.invalid/${randomUUID()}`;
  return {
    sourceId,
    url,
    urlHash: url,
    title: "Noticia de test",
    publishedAt: new Date("2001-01-01T12:00:00Z"),
    geoLevel: "nacional",
    ...overrides,
  };
}

const CHECK_VIOLATION = "23514";
const INSUFFICIENT_PRIVILEGE = "42501";

describe.skipIf(!db)("base de datos: noticias", () => {
  it("rechaza una noticia nacional con punto", async () => {
    await inRollback(async (tx) => {
      const sourceId = await createSource(tx);
      const code = await pgErrorCode(
        tx
          .insert(news)
          .values(item(sourceId, { geom: { x: -89.2, y: 13.7 }, departmentCode: "SLV.010" })),
      );
      expect(code).toBe(CHECK_VIOLATION);
    });
  });

  it("rechaza una noticia localizada sin punto o sin departamento", async () => {
    await inRollback(async (tx) => {
      const sourceId = await createSource(tx);
      const withoutPoint = item(sourceId, { geoLevel: "departamento", departmentCode: "SLV.010" });
      expect(await pgErrorCode(tx.insert(news).values(withoutPoint))).toBe(CHECK_VIOLATION);
    });
    await inRollback(async (tx) => {
      const sourceId = await createSource(tx);
      const withoutDepartment = item(sourceId, {
        geoLevel: "departamento",
        geom: { x: -89.2, y: 13.7 },
      });
      expect(await pgErrorCode(tx.insert(news).values(withoutDepartment))).toBe(CHECK_VIOLATION);
    });
  });

  it("rechaza un extracto de más de 300 caracteres", async () => {
    await inRollback(async (tx) => {
      const sourceId = await createSource(tx);
      const code = await pgErrorCode(
        tx.insert(news).values(item(sourceId, { summary: "x".repeat(301) })),
      );
      expect(code).toBe(CHECK_VIOLATION);
    });
  });

  it("pagina con cursor sin duplicar ni saltar noticias, también con horas empatadas", async () => {
    await inRollback(async (tx) => {
      const sourceId = await createSource(tx);
      // 25 items in 2001 (no real data there); every 3 share the exact same timestamp.
      const rows = Array.from({ length: 25 }, (_, i) =>
        item(sourceId, { publishedAt: new Date(Date.UTC(2001, 0, 1, 12, Math.floor(i / 3))) }),
      );
      await tx.insert(news).values(rows);

      const base: NewsQuery = {
        format: "json",
        since: new Date("2001-01-01T00:00:00Z"),
        until: new Date("2001-01-02T00:00:00Z"),
        categories: [],
        department: null,
        scope: "all",
        limit: 7,
        cursor: null,
      };
      const seen: string[] = [];
      let cursor: string | null = null;
      let pages = 0;
      do {
        const { decodeCursor } = await import("@/lib/news-cursor");
        const page = await listNews({ ...base, cursor: cursor ? decodeCursor(cursor) : null }, tx);
        seen.push(...page.items.map((i) => i.id));
        cursor = page.nextCursor;
        pages += 1;
      } while (cursor && pages < 10);

      expect(pages).toBe(4);
      expect(seen).toHaveLength(25);
      expect(new Set(seen).size).toBe(25);
    });
  });

  it("separa las noticias con ubicación (scope=map) de las nacionales (scope=national)", async () => {
    await inRollback(async (tx) => {
      const sourceId = await createSource(tx);
      const at = new Date(Date.UTC(2001, 0, 1, 12));
      await tx.insert(news).values([
        item(sourceId, { publishedAt: at }),
        item(sourceId, {
          publishedAt: at,
          geoLevel: "departamento",
          departmentCode: "SLV.010",
          geom: { x: -89.2, y: 13.7 },
        }),
      ]);
      const base: NewsQuery = {
        format: "json",
        since: new Date("2001-01-01T00:00:00Z"),
        until: new Date("2001-01-02T00:00:00Z"),
        categories: [],
        department: null,
        scope: "all",
        limit: 10,
        cursor: null,
      };
      const levels = async (scope: NewsQuery["scope"]) =>
        (await listNews({ ...base, scope }, tx)).items.map((i) => i.geo.level);
      expect((await levels("all")).sort()).toEqual(["departamento", "nacional"]);
      expect(await levels("map")).toEqual(["departamento"]);
      expect(await levels("national")).toEqual(["nacional"]);
    });
  });

  it("el rol anónimo lee noticias pero no puede escribir", async () => {
    await inRollback(async (tx) => {
      const sourceId = await createSource(tx);
      await tx.insert(news).values(item(sourceId));
      await tx.execute(sql`SET LOCAL ROLE anon`);

      const visible = await tx.execute(
        sql`SELECT count(*)::int AS n FROM news WHERE source_id = ${sourceId}`,
      );
      expect(visible[0].n).toBe(1);

      const code = await pgErrorCode(tx.insert(news).values(item(sourceId)));
      expect(code).toBe(INSUFFICIENT_PRIVILEGE);
    });
  });

  it("el rol anónimo no ve fuentes inactivas", async () => {
    await inRollback(async (tx) => {
      const [inactive] = await tx
        .insert(sources)
        .values({
          name: "Fuente inactiva",
          feedUrl: `https://test.invalid/${randomUUID()}/rss`,
          homepage: "https://test.invalid",
          active: false,
        })
        .returning({ id: sources.id });
      await tx.execute(sql`SET LOCAL ROLE anon`);
      const rows = await tx.execute(sql`SELECT id FROM sources WHERE id = ${inactive.id}`);
      expect(rows).toHaveLength(0);
    });
  });
});
