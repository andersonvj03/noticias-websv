import { createHash } from "node:crypto";
import type { RawItem } from "./parse";

export const SUMMARY_MAX = 300;
const TITLE_MAX = 300;
/** Clock skew tolerated before a "future" date is replaced by the detection time. */
const FUTURE_TOLERANCE_MS = 15 * 60 * 1000;

/** Query parameters that only track the visit: removed from the canonical URL. */
const TRACKING_PARAM =
  /^(utm_[a-z_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|_ga|_gl|ref_src|nisv)$/i;

export interface NormalizedItem {
  url: string;
  urlHash: string;
  title: string;
  summary: string | null;
  imageUrl: string | null;
  publishedAt: Date;
}

/** Absolute http(s) URL without tracking parameters or fragment; `null` if not a web URL. */
export function canonicalUrl(link: string, base: string): string | null {
  let url: URL;
  try {
    url = new URL(link.trim(), base);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAM.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.toString().replace(/\?$/, "");
}

export const hashUrl = (url: string) => createHash("sha256").update(url).digest("hex");

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  ntilde: "ñ",
  Ntilde: "Ñ",
  uuml: "ü",
  Uuml: "Ü",
  iexcl: "¡",
  iquest: "¿",
  laquo: "«",
  raquo: "»",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  deg: "°",
  ordm: "º",
  ordf: "ª",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code =
        entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

/** Plain text from feed HTML: no tags, decoded entities, single spaces, no WordPress footers. */
export function cleanText(html: string): string {
  const text = decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/p>/gi, " ")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
  return text
    .replace(
      /\s*(The post|La entrada) .{1,300}? (appeared first on|se publicó primero en) .{1,120}$/i,
      "",
    )
    .replace(/\s*\[(…|\.\.\.)\]\s*$/, "")
    .trim();
}

/** Cuts at a word boundary and adds "…" so the result is at most `max` characters. */
export function truncateWords(text: string, max = SUMMARY_MAX): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[\s.,;:!?¡¿«“"'(–—-]+$/, "")}…`;
}

function publishedAtOf(value: string | null, detectedAt: Date): Date {
  const time = value ? Date.parse(value) : NaN;
  if (Number.isNaN(time) || time > detectedAt.getTime() + FUTURE_TOLERANCE_MS) return detectedAt;
  return new Date(time);
}

/** Cleans one feed item. Returns `null` when it has no usable link or title. */
export function normalizeItem(
  raw: RawItem,
  homepage: string,
  detectedAt: Date,
): NormalizedItem | null {
  const url = canonicalUrl(raw.link, homepage);
  const title = truncateWords(cleanText(raw.title), TITLE_MAX);
  if (!url || !title) return null;

  const summaryText = raw.description ? cleanText(raw.description) : "";
  // Some feeds repeat the headline as the description: no value in storing it twice.
  const summary =
    summaryText && summaryText.toLowerCase() !== title.toLowerCase()
      ? truncateWords(summaryText)
      : null;
  const image = raw.imageUrl ? canonicalUrl(raw.imageUrl, homepage) : null;

  return {
    url,
    urlHash: hashUrl(url),
    title,
    summary,
    imageUrl: image?.startsWith("https://") ? image : null,
    publishedAt: publishedAtOf(raw.publishedAt, detectedAt),
  };
}
