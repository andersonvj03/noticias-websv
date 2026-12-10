// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { FeedError, RobotsDisallowedError } from "../lib/errors";
import {
  assertAllowed,
  fetchFeed,
  fetchRobots,
  mapWithConcurrency,
  USER_AGENT,
  type FetchLike,
} from "./fetch";

const respond = (body: string, init: ResponseInit = {}) => new Response(body, init);

describe("fetchFeed", () => {
  it("sends our User-Agent and the cache validators, and returns the new ones", async () => {
    const fetchImpl = vi.fn<FetchLike>(async () =>
      respond("<rss/>", {
        headers: { etag: '"v2"', "last-modified": "Thu, 10 Dec 2026 20:00:00 GMT" },
      }),
    );
    const result = await fetchFeed(
      "https://a.example/feed/",
      { etag: '"v1"', lastModified: "Wed, 09 Dec 2026 20:00:00 GMT" },
      fetchImpl,
    );
    const headers = fetchImpl.mock.calls[0][1]!.headers as Record<string, string>;
    expect(headers["User-Agent"]).toBe(USER_AGENT);
    expect(USER_AGENT).not.toMatch(/@/);
    expect(headers["If-None-Match"]).toBe('"v1"');
    expect(headers["If-Modified-Since"]).toBe("Wed, 09 Dec 2026 20:00:00 GMT");
    expect(result).toEqual({
      status: "ok",
      body: "<rss/>",
      etag: '"v2"',
      lastModified: "Thu, 10 Dec 2026 20:00:00 GMT",
    });
  });

  it("returns not-modified on 304", async () => {
    const fetchImpl: FetchLike = async () => new Response(null, { status: 304 });
    expect(
      await fetchFeed("https://a.example/f", { etag: "x", lastModified: null }, fetchImpl),
    ).toEqual({ status: "not-modified" });
  });

  it("turns HTTP and network errors into FeedError", async () => {
    await expect(
      fetchFeed("https://a.example/f", { etag: null, lastModified: null }, async () =>
        respond("", { status: 503 }),
      ),
    ).rejects.toThrow(/503/);
    const timeout = Object.assign(new Error("timeout"), { name: "TimeoutError" });
    await expect(
      fetchFeed("https://a.example/f", { etag: null, lastModified: null }, async () => {
        throw timeout;
      }),
    ).rejects.toThrow(/sin respuesta en 10 s/);
  });
});

describe("robots", () => {
  it("allows everything when robots.txt does not exist", async () => {
    const robots = await fetchRobots("https://a.example", async () => respond("", { status: 404 }));
    expect(() => assertAllowed(robots, "https://a.example/feed/")).not.toThrow();
  });

  it("skips the source if robots.txt fails with a server error", async () => {
    await expect(
      fetchRobots("https://a.example", async () => respond("", { status: 500 })),
    ).rejects.toBeInstanceOf(FeedError);
  });

  it("rejects a feed the robots.txt disallows", async () => {
    const robots = await fetchRobots("https://a.example", async () =>
      respond("User-agent: *\nDisallow: /"),
    );
    expect(() => assertAllowed(robots, "https://a.example/feed/")).toThrow(RobotsDisallowedError);
  });
});

describe("mapWithConcurrency", () => {
  it("never runs more than `limit` tasks at once and keeps the order, isolating failures", async () => {
    let running = 0;
    let peak = 0;
    const results = await mapWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (n) => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running -= 1;
      if (n === 3) throw new Error("falla");
      return n * 10;
    });
    expect(peak).toBe(2);
    expect(results.map((r) => (r.status === "fulfilled" ? r.value : "x"))).toEqual([
      10,
      20,
      "x",
      40,
      50,
      60,
    ]);
  });
});
