// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FeedError } from "../lib/errors";
import { parseFeed } from "./parse";

const fixture = (name: string) => readFileSync(`src/ingest/__fixtures__/${name}`, "utf8");

describe("parseFeed", () => {
  it("reads a WordPress feed, ignoring content:encoded and dropping items without title", async () => {
    const { items, skipped } = await parseFeed(fixture("wordpress.xml"));
    expect(items).toHaveLength(3);
    expect(skipped).toBe(1);
    const [first] = items;
    expect(first.title).toContain("Capturan a pandilleros");
    expect(first.description).toContain("Polic&iacute;a");
    expect(JSON.stringify(items)).not.toContain("ARTÍCULO COMPLETO");
    expect(first.imageUrl).toBe("https://diario.example/img/operativo.jpg");
    expect(first.publishedAt).toBe("2026-12-10T20:45:46.000Z");
  });

  it("reads a sitemap RSS with no description nor date", async () => {
    const { items } = await parseFeed(fixture("sitemap-rss.xml"));
    expect(items).toEqual([
      {
        title: "Lluvias por onda tropical afectarán la zona costera",
        link: "https://otro.example/noticias/lluvias-onda-tropical/",
        description: null,
        publishedAt: null,
        imageUrl: null,
      },
    ]);
  });

  it("reads Atom", async () => {
    const { items } = await parseFeed(fixture("atom.xml"));
    expect(items[0]).toMatchObject({
      link: "https://atom.example/educacion/aulas",
      publishedAt: "2026-12-10T15:30:00.000Z",
    });
  });

  it("tolerates leading whitespace before the XML declaration", async () => {
    const { items } = await parseFeed(`\n\n  ${fixture("atom.xml")}`);
    expect(items).toHaveLength(1);
  });

  it("throws FeedError for invalid XML", async () => {
    await expect(parseFeed(fixture("broken.xml"))).rejects.toBeInstanceOf(FeedError);
    await expect(parseFeed("<html><body>Not a feed</body></html>")).rejects.toBeInstanceOf(
      FeedError,
    );
  });
});
