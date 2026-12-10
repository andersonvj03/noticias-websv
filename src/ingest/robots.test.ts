import { describe, expect, it } from "vitest";
import { isAllowed, parseRobots } from "./robots";

const TOKEN = "NoticiasInteractivasSV";

describe("robots.txt", () => {
  it("allows everything when there are no rules or the Disallow is empty", () => {
    expect(isAllowed(parseRobots(""), TOKEN, "/feed/")).toBe(true);
    expect(isAllowed(parseRobots("User-agent: *\nDisallow:"), TOKEN, "/feed/")).toBe(true);
  });

  it("blocks with User-agent: * / Disallow: /", () => {
    expect(isAllowed(parseRobots("User-agent: *\nDisallow: /"), TOKEN, "/feed/")).toBe(false);
  });

  it("ignores groups for other bots (e.g. AI crawlers blocked by name)", () => {
    const robots = parseRobots(
      "User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: *\nDisallow: /api/\n",
    );
    expect(isAllowed(robots, TOKEN, "/rss.xml")).toBe(true);
    expect(isAllowed(robots, TOKEN, "/api/x")).toBe(false);
    expect(isAllowed(robots, "ClaudeBot", "/rss.xml")).toBe(false);
  });

  it("uses a group that names our bot instead of *", () => {
    const robots = parseRobots(
      "User-agent: *\nDisallow: /\n\nUser-agent: noticiasinteractivassv\nAllow: /feed/\nDisallow: /",
    );
    expect(isAllowed(robots, TOKEN, "/feed/")).toBe(true);
    expect(isAllowed(robots, TOKEN, "/otra/")).toBe(false);
  });

  it("supports * and $ wildcards (section feeds blocked, main feed allowed)", () => {
    const robots = parseRobots("User-agent: *\nDisallow: /*/feed/\nDisallow: /*.pdf$");
    expect(isAllowed(robots, TOKEN, "/feed/")).toBe(true);
    expect(isAllowed(robots, TOKEN, "/deportes/feed/")).toBe(false);
    expect(isAllowed(robots, TOKEN, "/doc.pdf")).toBe(false);
    expect(isAllowed(robots, TOKEN, "/doc.pdf?x=1")).toBe(true);
  });

  it("the longest match wins and Allow wins ties", () => {
    const robots = parseRobots(
      "User-agent: *\nDisallow: /feed\nAllow: /feed/\nAllow: /x\nDisallow: /x",
    );
    expect(isAllowed(robots, TOKEN, "/feed/")).toBe(true);
    expect(isAllowed(robots, TOKEN, "/feedx")).toBe(false);
    expect(isAllowed(robots, TOKEN, "/x")).toBe(true);
  });

  it("ignores comments, unknown fields and rules before any User-agent", () => {
    const robots = parseRobots(
      "Disallow: /\n# comentario\nSitemap: https://x.example/s.xml\nUser-agent: * # todos\nCrawl-delay: 25\nDisallow: /wp-admin/",
    );
    expect(isAllowed(robots, TOKEN, "/feed/")).toBe(true);
    expect(isAllowed(robots, TOKEN, "/wp-admin/x")).toBe(false);
  });
});
