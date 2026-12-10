// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const listNews = vi.fn();
const listNewsGeoJSON = vi.fn();
vi.mock("@/db/queries/news", () => ({ listNews, listNewsGeoJSON }));

const { GET } = await import("./route");
const call = (qs = "") => GET(new NextRequest(`http://localhost/api/news${qs}`));

describe("GET /api/news", () => {
  beforeEach(() => {
    listNews.mockReset().mockResolvedValue({ items: [], nextCursor: null });
    listNewsGeoJSON.mockReset().mockResolvedValue({ type: "FeatureCollection", features: [] });
  });

  it("returns 400 with a message and no caching for invalid parameters", async () => {
    const res = await call("?limit=500");
    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: "limit debe estar entre 1 y 100" });
    expect(listNews).not.toHaveBeenCalled();
  });

  it("returns a JSON page cacheable for 30 s on the CDN", async () => {
    const res = await call("?category=salud");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, s-maxage=30, stale-while-revalidate=60");
    expect(await res.json()).toEqual({ items: [], nextCursor: null });
    expect(listNews.mock.calls[0][0]).toMatchObject({ categories: ["salud"], limit: 50 });
  });

  it("returns GeoJSON with its media type", async () => {
    const res = await call("?format=geojson");
    expect(res.headers.get("content-type")).toBe("application/geo+json");
    expect((await res.json()).type).toBe("FeatureCollection");
    expect(listNewsGeoJSON).toHaveBeenCalledOnce();
  });

  it("hides database errors behind a 500 that is not cached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    listNews.mockRejectedValue(new Error("connection refused"));
    const res = await call();
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(JSON.stringify(await res.json())).not.toContain("connection refused");
  });
});
