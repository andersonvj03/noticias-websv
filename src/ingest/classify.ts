import { z } from "zod";
import rulesFile from "../../data/categories.json";
import { CATEGORIES, type CategorySlug } from "../lib/categories";

const TITLE_WEIGHT = 3;
const SUMMARY_WEIGHT = 1;

const slugs = CATEGORIES.map((c) => c.slug).filter((s) => s !== "otros") as [
  CategorySlug,
  ...CategorySlug[],
];
const rulesSchema = z.object({
  rules: z.partialRecord(z.enum(slugs), z.array(z.string().min(1)).min(1)),
});

/** Lowercase, no accents, single spaces: "Régimen  de Excepción" → "regimen de excepcion". */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function keywordRegExp(keyword: string): RegExp {
  const folded = foldText(keyword);
  const prefix = folded.endsWith("*");
  const body = (prefix ? folded.slice(0, -1) : folded).replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  // Whole words only: "bus" must not match "busca"; "golea*" matches "goleada". (In a /u
  // regex "-" must not be escaped outside a character class, so it is left as is.)
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${body}${prefix ? "[\\p{L}\\p{N}]*" : ""}(?![\\p{L}\\p{N}])`,
    "gu",
  );
}

export type Classifier = (title: string, summary: string | null) => CategorySlug;

/** Builds a keyword classifier from data/categories.json (or the given rules, for tests). */
export function createClassifier(raw: unknown = rulesFile): Classifier {
  const { rules } = rulesSchema.parse(raw);
  // Order of the file = tie-break priority.
  const compiled = Object.entries(rules).map(([category, keywords]) => ({
    category: category as CategorySlug,
    patterns: (keywords ?? []).map(keywordRegExp),
  }));

  return (title, summary) => {
    const foldedTitle = foldText(title);
    const foldedSummary = summary ? foldText(summary) : "";
    let best: { category: CategorySlug; score: number } | null = null;
    for (const { category, patterns } of compiled) {
      let score = 0;
      for (const pattern of patterns) {
        score += (foldedTitle.match(pattern)?.length ?? 0) * TITLE_WEIGHT;
        score += (foldedSummary.match(pattern)?.length ?? 0) * SUMMARY_WEIGHT;
      }
      if (score > 0 && (!best || score > best.score)) best = { category, score };
    }
    return best?.category ?? "otros";
  };
}
