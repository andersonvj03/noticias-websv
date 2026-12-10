import { describe, expect, it } from "vitest";
import {
  canonicalUrl,
  cleanText,
  decodeEntities,
  hashUrl,
  normalizeItem,
  SUMMARY_MAX,
  truncateWords,
} from "./normalize";

const HOME = "https://diario.example";
const DETECTED = new Date("2026-12-10T23:00:00Z");

describe("canonicalUrl", () => {
  it("removes tracking parameters and the fragment, keeping real parameters sorted", () => {
    expect(
      canonicalUrl("https://diario.example/a/?utm_source=rss&id=7&fbclid=x&b=2#comentarios", HOME),
    ).toBe("https://diario.example/a/?b=2&id=7");
  });

  it("gives the same URL (and hash) for the same article with different utm_*", () => {
    const a = canonicalUrl("https://diario.example/n/?utm_source=rss", HOME)!;
    const b = canonicalUrl("https://diario.example/n/?utm_medium=feed&utm_campaign=x", HOME)!;
    expect(a).toBe("https://diario.example/n/");
    expect(hashUrl(a)).toBe(hashUrl(b));
  });

  it("resolves relative links and rejects non-web URLs", () => {
    expect(canonicalUrl("/n/1", HOME)).toBe("https://diario.example/n/1");
    expect(canonicalUrl("javascript:alert(1)", HOME)).toBeNull();
    expect(canonicalUrl("mailto:a@b.c", HOME)).toBeNull();
  });
});

describe("text cleaning", () => {
  it("decodes named and numeric entities", () => {
    expect(decodeEntities("Polic&iacute;a &amp; &#8220;Ra&#237;ces&#8221; &#x2014; &bogus;")).toBe(
      "Policía & “Raíces” — &bogus;",
    );
  });

  it("strips HTML, scripts and WordPress footers", () => {
    expect(
      cleanText(
        '<p>Texto <b>importante</b>.</p><script>x()</script><p>The post <a href="#">Algo</a> appeared first on <a href="#">Diario</a>.</p>',
      ),
    ).toBe("Texto importante .");
    expect(cleanText("Inicio del texto [&#8230;]")).toBe("Inicio del texto");
    expect(cleanText("Uno. La entrada Algo se publicó primero en Diario.")).toBe("Uno.");
  });

  it("truncates to ≤ 300 characters at a word boundary with an ellipsis", () => {
    const text = "palabra ".repeat(60).trim();
    const out = truncateWords(text);
    expect(out.length).toBeLessThanOrEqual(SUMMARY_MAX);
    expect(out.endsWith("palabra…")).toBe(true);
    expect(truncateWords("corto")).toBe("corto");
  });
});

describe("normalizeItem", () => {
  const raw = {
    title: "  Titular &amp; más ",
    link: "https://diario.example/n/?utm_source=rss",
    description: "<p>Extracto <i>limpio</i>.</p>",
    publishedAt: "Thu, 10 Dec 2026 20:45:46 +0000",
    imageUrl: "https://diario.example/img.jpg",
  };

  it("cleans every field and keeps the publication time in UTC", () => {
    const item = normalizeItem(raw, HOME, DETECTED)!;
    expect(item).toMatchObject({
      url: "https://diario.example/n/",
      title: "Titular & más",
      summary: "Extracto limpio .",
      imageUrl: "https://diario.example/img.jpg",
    });
    expect(item.publishedAt.toISOString()).toBe("2026-12-10T20:45:46.000Z");
    expect(item.urlHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("uses the detection time when the date is missing, invalid or in the future", () => {
    for (const publishedAt of [null, "ayer", "2027-01-01T00:00:00Z"]) {
      expect(normalizeItem({ ...raw, publishedAt }, HOME, DETECTED)!.publishedAt).toEqual(DETECTED);
    }
  });

  it("drops a summary equal to the title and insecure images", () => {
    const item = normalizeItem(
      { ...raw, description: "Titular &amp; más", imageUrl: "http://diario.example/i.jpg" },
      HOME,
      DETECTED,
    )!;
    expect(item.summary).toBeNull();
    expect(item.imageUrl).toBeNull();
  });

  it("returns null without a usable link or title", () => {
    expect(normalizeItem({ ...raw, link: "javascript:void(0)" }, HOME, DETECTED)).toBeNull();
    expect(normalizeItem({ ...raw, title: "<b> </b>" }, HOME, DETECTED)).toBeNull();
  });
});
