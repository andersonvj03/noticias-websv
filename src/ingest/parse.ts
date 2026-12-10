import Parser from "rss-parser";
import { z } from "zod";
import { FeedError } from "../lib/errors";

/** An item as it comes from the feed, before cleaning. Never includes the full article. */
export interface RawItem {
  title: string;
  link: string;
  /** HTML or text excerpt from `<description>` / `<summary>` (not `content:encoded`). */
  description: string | null;
  publishedAt: string | null;
  imageUrl: string | null;
}

type CustomItem = {
  mediaContent?: { $?: { url?: string; medium?: string; type?: string } }[];
  mediaThumbnail?: { $?: { url?: string } };
};

const parser: Parser<object, CustomItem> = new Parser({
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail"],
    ],
  },
});

const itemSchema = z.object({
  title: z.string().trim().min(1),
  link: z.string().trim().min(1),
  description: z.string().nullable(),
  publishedAt: z.string().nullable(),
  imageUrl: z.string().nullable(),
});

const imgSrc = (html: string | undefined) => /<img[^>]+src=["']([^"']+)["']/i.exec(html ?? "")?.[1];

function imageOf(item: Parser.Item & CustomItem): string | null {
  const fromEnclosure = item.enclosure?.type?.startsWith("image/") ? item.enclosure.url : undefined;
  const fromMedia = item.mediaContent?.find(
    (m) => m.$?.medium === "image" || m.$?.type?.startsWith("image/"),
  )?.$?.url;
  return fromEnclosure ?? fromMedia ?? item.mediaThumbnail?.$?.url ?? imgSrc(item.content) ?? null;
}

/**
 * Parses an RSS/Atom document. Items without title or link are dropped (counted in
 * `skipped`); a document that is not a feed throws `FeedError`.
 */
export async function parseFeed(xml: string): Promise<{ items: RawItem[]; skipped: number }> {
  let feed: Parser.Output<CustomItem>;
  try {
    feed = await parser.parseString(xml.trimStart());
  } catch (error) {
    throw new FeedError(
      `El feed no es XML válido: ${error instanceof Error ? error.message.split("\n")[0] : error}`,
      { cause: error },
    );
  }

  const items: RawItem[] = [];
  let skipped = 0;
  for (const item of feed.items ?? []) {
    const parsed = itemSchema.safeParse({
      title: item.title ?? "",
      link: item.link ?? item.guid ?? "",
      // rss-parser puts <description>/<summary> in `content`; `content:encoded` (the full
      // article some outlets include) lives in another field and is deliberately ignored.
      description: item.content ?? item.summary ?? null,
      publishedAt: item.isoDate ?? item.pubDate ?? null,
      imageUrl: imageOf(item),
    });
    if (parsed.success) items.push(parsed.data);
    else skipped += 1;
  }
  return { items, skipped };
}
