// @vitest-environment node
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Queryable } from "../db/types";
import type { FetchLike } from "./fetch";
import type { SourceEntry } from "./sources";

// The database layer is replaced: this suite tests the orchestration only.
const persisted: { sourceId: string; urls: string[]; categories: string[] }[] = [];
const failures: { sourceId: string; message: string }[] = [];
vi.mock("./persist", () => ({
  syncSources: vi.fn(
    async (_db: unknown, catalog: SourceEntry[]) =>
      new Map(catalog.map((s) => [s.slug, { id: `id-${s.slug}`, etag: null, lastModified: null }])),
  ),
  persistItems: vi.fn(
    async (_db: unknown, sourceId: string, items: { url: string; category: string }[]) => {
      persisted.push({
        sourceId,
        urls: items.map((i) => i.url),
        categories: items.map((i) => i.category),
      });
      return items.length;
    },
  ),
  existingHashes: vi.fn(async () => new Set<string>()),
  recordSuccess: vi.fn(async () => {}),
  recordFailure: vi.fn(async (_db: unknown, sourceId: string, _at: Date, message: string) => {
    failures.push({ sourceId, message });
  }),
}));

const { runIngest } = await import("./run");
const fixture = (name: string) => readFileSync(`src/ingest/__fixtures__/${name}`, "utf8");

const source = (slug: string, feedUrl: string, extra: Partial<SourceEntry> = {}): SourceEntry => ({
  slug,
  name: slug,
  feedUrl,
  homepage: new URL(feedUrl).origin,
  active: true,
  robots: "-",
  terms: "-",
  ...extra,
});

const ROUTES: Record<string, () => Response> = {
  "https://diario.example/robots.txt": () => new Response("User-agent: *\nDisallow: /wp-admin/"),
  "https://diario.example/feed/": () => new Response(fixture("wordpress.xml")),
  "https://roto.example/robots.txt": () => new Response("", { status: 404 }),
  "https://roto.example/feed/": () => new Response(fixture("broken.xml")),
  "https://caido.example/robots.txt": () => new Response("", { status: 404 }),
  "https://prohibido.example/robots.txt": () => new Response("User-agent: *\nDisallow: /"),
  "https://vacio.example/robots.txt": () => new Response("", { status: 404 }),
  "https://vacio.example/feed/": () =>
    new Response(
      '<?xml version="1.0"?><rss version="2.0"><channel><title>x</title></channel></rss>',
    ),
};

const fetchImpl = vi.fn<FetchLike>(async (url) => {
  const route = ROUTES[url.replace(/\?.*$/, "")];
  if (!route) throw new TypeError("fetch failed: ECONNREFUSED");
  return route();
});

describe("runIngest", () => {
  beforeEach(() => {
    persisted.length = 0;
    failures.length = 0;
    fetchImpl.mockClear();
  });

  it("processes every source and a broken one does not stop the others", async () => {
    const report = await runIngest({
      db: {} as Queryable,
      fetchImpl,
      now: () => new Date("2026-12-10T23:00:00Z"),
      catalog: [
        source("diario", "https://diario.example/feed/"),
        source("roto", "https://roto.example/feed/"),
        source("caido", "https://caido.example/feed/"),
        source("prohibido", "https://prohibido.example/feed/"),
        source("vacio", "https://vacio.example/feed/"),
        source("inactivo", "https://inactivo.example/feed/", { active: false }),
      ],
    });

    const bySlug = Object.fromEntries(report.sources.map((s) => [s.slug, s]));
    expect(Object.keys(bySlug)).toEqual(["diario", "roto", "caido", "prohibido", "vacio"]);

    // 4 items in the fixture: 1 without title, 1 repeated with other utm_* → 2 unique.
    expect(bySlug.diario).toMatchObject({ status: "ok", items: 2, inserted: 2, skipped: 1 });
    expect(persisted[0].urls).toEqual([
      "https://diario.example/nacionales/capturan-pandilleros/",
      "https://diario.example/cultura/festival-suchitoto/",
    ]);
    expect(persisted[0].categories).toEqual(["seguridad", "cultura"]);

    expect(bySlug.roto).toMatchObject({ status: "error", error: expect.stringMatching(/XML/) });
    expect(bySlug.caido).toMatchObject({
      status: "error",
      error: expect.stringMatching(/conectar/),
    });
    expect(bySlug.prohibido).toMatchObject({
      status: "error",
      error: expect.stringMatching(/robots/),
    });
    expect(bySlug.vacio).toMatchObject({ status: "error", error: "El feed llegó sin noticias" });
    expect(failures.map((f) => f.sourceId).sort()).toEqual([
      "id-caido",
      "id-prohibido",
      "id-roto",
      "id-vacio",
    ]);
    expect(report.totals).toEqual({ inserted: 2, duplicates: 0, errors: 4 });
  });

  it("adds a cache-buster that changes every 5 minutes for sources that need it", async () => {
    await runIngest({
      db: {} as Queryable,
      fetchImpl,
      now: () => new Date("2026-12-10T23:00:00Z"),
      catalog: [source("diario", "https://diario.example/feed/", { cacheBust: true })],
    });
    const feedCall = fetchImpl.mock.calls.find(([u]) =>
      u.startsWith("https://diario.example/feed/"),
    );
    expect(feedCall?.[0]).toBe(
      `https://diario.example/feed/?nisv=${Math.floor(Date.parse("2026-12-10T23:00:00Z") / 300000)}`,
    );
  });
});
