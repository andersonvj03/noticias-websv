import { z } from "zod";
import type { GazetteerEntry } from "./gazetteer";
import { foldWithMap } from "./normalize-text";

export type Field = "title" | "summary";

/** A gazetteer name found in the text. `entries` are all the areas with that name. */
export interface Match {
  field: Field;
  normalized: string;
  /** Text as written in the original. */
  original: string;
  /** Position in the folded text. */
  start: number;
  end: number;
  entries: GazetteerEntry[];
  /** Folded words right before the match (for "en", "departamento de", "ciudad de"…). */
  before: string;
}

export const stoplistSchema = z.object({
  phrases: z.array(z.string().min(2)),
  institutions: z.array(z.string().min(2)),
  foreign: z.array(z.string().min(2)),
});
export type Stoplist = z.infer<typeof stoplistSchema>;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NOT_WORD = "[^\\p{L}\\p{N}]";
/**
 * Words that may be lowercase in the text: connectors inside proper names ("Concepción de
 * Ataco") and generic heads of places ("mercado San Miguelito", "playa San Diego").
 */
const CONNECTORS = new Set([
  "de",
  "del",
  "la",
  "las",
  "los",
  "el",
  "y",
  "mercado",
  "parque",
  "playa",
  "lago",
  "laguna",
  "hospital",
  "estadio",
  "volcan",
  "centro",
  "colonia",
  "puerto",
  "aeropuerto",
  "plaza",
  "isla",
  "bahia",
  "golfo",
  "barra",
  "frontera",
  "cerro",
  "museo",
  "paseo",
  "bulevar",
  "carretera",
  "anillo",
  "ruta",
  "ciudad",
  "torre",
]);

/** Alternation of terms, longest first, so "San Francisco Morazán" wins over "Morazán". */
function alternation(terms: string[]): RegExp {
  const sorted = [...new Set(terms)].sort((a, b) => b.length - a.length).map(escape);
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${sorted.join("|")})(?![\\p{L}\\p{N}])`, "gu");
}

/** True if every capitalized word of `term` starts with a capital in the original text too. */
function capitalizationMatches(term: string, original: string): boolean {
  const termWords = term.split(/\s+/);
  const originalWords = original.split(/\s+/);
  if (termWords.length !== originalWords.length) return false;
  return termWords.every((word, i) => {
    const first = word.charAt(0);
    const isCapitalized = first !== first.toLowerCase();
    if (!isCapitalized || CONNECTORS.has(foldWithMap(word).text)) return true;
    const got = originalWords[i].replace(/^[^\p{L}\p{N}]+/u, "").charAt(0);
    return got !== got.toLowerCase();
  });
}

export interface Matcher {
  find(text: string, field: Field): Match[];
  /** Folded text contains any of the institution phrases. */
  hasInstitution(foldedText: string): boolean;
  /** Folded text mentions a foreign country or city. */
  hasForeign(foldedText: string): boolean;
}

export function createMatcher(gazetteer: GazetteerEntry[], stoplist: Stoplist): Matcher {
  const byName = new Map<string, GazetteerEntry[]>();
  for (const entry of gazetteer) {
    byName.set(entry.normalized, [...(byName.get(entry.normalized) ?? []), entry]);
  }
  const names = alternation([...byName.keys()]);
  const stops = alternation(stoplist.phrases);
  const institutions = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${stoplist.institutions.map(escape).join("|")})`,
    "u",
  );
  const foreign = alternation(stoplist.foreign);

  return {
    find(text, field) {
      const { text: folded, map } = foldWithMap(text);
      const blocked = [...folded.matchAll(stops)].map((m) => [m.index, m.index + m[0].length]);
      const matches: Match[] = [];

      for (const m of folded.matchAll(names)) {
        const start = m.index;
        const end = start + m[0].length;
        if (blocked.some(([s, e]) => start < e && end > s)) continue;
        const original = text.slice(map[start], map[end - 1] + 1);
        const entries = (byName.get(m[0]) ?? []).filter((e) =>
          e.exactCase ? original === e.term : capitalizationMatches(e.term, original),
        );
        if (entries.length === 0) continue;
        // Last three words before the name, without punctuation: "detenido en", "departamento de".
        const before = folded
          .slice(0, start)
          .replace(new RegExp(NOT_WORD, "gu"), " ")
          .trim()
          .split(/\s+/)
          .slice(-3)
          .join(" ");
        matches.push({ field, normalized: m[0], original, start, end, entries, before });
      }
      return matches;
    },
    hasInstitution: (folded) => institutions.test(folded),
    hasForeign: (folded) => {
      foreign.lastIndex = 0;
      return foreign.test(folded);
    },
  };
}
