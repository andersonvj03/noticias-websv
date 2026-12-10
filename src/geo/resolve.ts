/**
 * Picks where a news item happens from the gazetteer matches — spec/features/005.
 * Rules first: explainable, free and reproducible. In doubt, go up a level or stay national.
 */
import type { AreaLevel } from "../types/geo";
import type { GazetteerEntry } from "./gazetteer";
import type { Match, Matcher } from "./match";
import { foldText } from "./normalize-text";

/** Below this the item is treated as national (spec 005 and tech-stack.md). */
export const CONFIDENCE_THRESHOLD = 0.6;

export interface Resolution {
  level: AreaLevel | "nacional";
  code: string | null;
  departmentCode: string | null;
  municipalityCode: string | null;
  districtCode: string | null;
  confidence: number;
  /** Short explanation in Spanish, for `pnpm geo:eval` and debugging. */
  reason: string;
}

const NATIONAL = (reason: string, confidence = 0): Resolution => ({
  level: "nacional",
  code: null,
  departmentCode: null,
  municipalityCode: null,
  districtCode: null,
  confidence,
  reason,
});

const BASE_SCORE: Record<GazetteerEntry["kind"], Record<AreaLevel, number>> = {
  place: { departamento: 0.9, municipio: 0.9, distrito: 0.9 },
  variant: { departamento: 0.8, municipio: 0.85, distrito: 0.85 },
  official: { departamento: 0.75, municipio: 0.85, distrito: 0.8 },
};
const FIELD_FACTOR = { title: 1, summary: 0.8 } as const;
const STRONG_PREPOSITIONS = new Set(["en", "desde", "hacia"]);
const WEAK_PREPOSITIONS = new Set(["de", "del", "a"]);
/** Two departments closer than this are a conflict: the item stays national. */
const CONFLICT_MARGIN = 0.15;
const SUPPORT_BONUS = 0.1;
const FOREIGN_FACTOR = 0.85;

interface Candidate {
  entry: GazetteerEntry;
  match: Match;
  score: number;
  /** The same name is also its department ("San Miguel", "Santa Ana"…). */
  capitalAmbiguity: boolean;
  cue: "departamento" | "ciudad" | null;
}

function cueOf(before: string): Candidate["cue"] {
  if (/(^| )departamento de$/.test(before)) return "departamento";
  if (/(^| )(ciudad|distrito|alcaldia|municipio|cabecera) de$/.test(before)) return "ciudad";
  return null;
}

function scoreOf(entry: GazetteerEntry, match: Match): number {
  const lastWord = match.before.split(" ").at(-1) ?? "";
  const preposition = STRONG_PREPOSITIONS.has(lastWord)
    ? 0.1
    : WEAK_PREPOSITIONS.has(lastWord)
      ? 0.05
      : 0;
  return BASE_SCORE[entry.kind][entry.level] * FIELD_FACTOR[match.field] + preposition;
}

const common = <T>(values: T[]): T | null =>
  values.length > 0 && values.every((v) => v === values[0]) ? values[0] : null;

export type Geolocator = (title: string, summary: string | null) => Resolution;

export function createResolver(matcher: Matcher): Geolocator {
  return (title, summary) => {
    const matches = [
      ...matcher.find(title, "title"),
      ...(summary ? matcher.find(summary, "summary") : []),
    ];
    if (matches.length === 0) return NATIONAL("Sin topónimos");

    let candidates: Candidate[] = matches.flatMap((match) =>
      match.entries.map((entry) => ({
        entry,
        match,
        score: scoreOf(entry, match),
        capitalAmbiguity:
          entry.level !== "departamento" &&
          match.entries.some(
            (e) => e.level === "departamento" && e.departmentCode === entry.departmentCode,
          ),
        cue: cueOf(match.before),
      })),
    );

    // Weak names (repeated, common words, foreign homonyms) only count next to their department.
    const evidence = new Set(
      candidates.filter((c) => !c.entry.weak).map((c) => c.entry.departmentCode),
    );
    candidates = candidates.filter((c) => !c.entry.weak || evidence.has(c.entry.departmentCode));
    if (candidates.length === 0) return NATIONAL("Solo nombres ambiguos sin su departamento");

    // Score per department: best mention plus a bonus for other names that support it.
    const byDepartment = new Map<string, Candidate[]>();
    for (const c of candidates) {
      byDepartment.set(c.entry.departmentCode, [
        ...(byDepartment.get(c.entry.departmentCode) ?? []),
        c,
      ]);
    }
    const ranked = [...byDepartment.entries()]
      .map(([code, list]) => {
        const distinctMentions = new Set(list.map((c) => `${c.match.field}:${c.match.start}`)).size;
        const best = Math.max(...list.map((c) => c.score));
        return {
          code,
          list,
          score: Math.min(1, best + SUPPORT_BONUS * Math.min(2, distinctMentions - 1)),
        };
      })
      .sort((a, b) => b.score - a.score);

    const [best, second] = ranked;
    if (second && second.score >= best.score - CONFLICT_MARGIN) {
      return NATIONAL("Departamentos en conflicto", best.score);
    }

    const folded = foldText(`${title} ${summary ?? ""}`);
    const onlyCapitalName = best.list.every(
      (c) =>
        c.entry.kind === "official" && (c.entry.level === "departamento" || c.capitalAmbiguity),
    );
    if (best.code === "SLV.010" && onlyCapitalName && matcher.hasInstitution(folded)) {
      return NATIONAL("Institución nacional con sede en San Salvador", best.score);
    }

    let confidence = best.score;
    if (matcher.hasForeign(folded)) confidence *= FOREIGN_FACTOR;
    confidence = Math.round(confidence * 100) / 100;
    if (confidence < CONFIDENCE_THRESHOLD) return NATIONAL("Confianza baja", confidence);

    // Most specific level the text supports inside the winning department.
    const forcedDepartment = best.list.some((c) => c.cue === "departamento");
    const specific = forcedDepartment
      ? []
      : best.list.filter(
          (c) => c.entry.level !== "departamento" && (!c.capitalAmbiguity || c.cue === "ciudad"),
        );
    const districts = specific.filter((c) => c.entry.level === "distrito");
    const districtCode = common([...new Set(districts.map((c) => c.entry.code))].sort());
    const municipalityCode = common(
      [...new Set(specific.map((c) => c.entry.municipalityCode))].sort(),
    );

    if (districtCode && municipalityCode) {
      return {
        level: "distrito",
        code: districtCode,
        departmentCode: best.code,
        municipalityCode,
        districtCode,
        confidence,
        reason: `Distrito: ${districts[0].match.original}`,
      };
    }
    if (municipalityCode) {
      return {
        level: "municipio",
        code: municipalityCode,
        departmentCode: best.code,
        municipalityCode,
        districtCode: null,
        confidence,
        reason:
          districts.length > 1
            ? "Varios distritos del mismo municipio"
            : `Municipio: ${specific[0].match.original}`,
      };
    }
    return {
      level: "departamento",
      code: best.code,
      departmentCode: best.code,
      municipalityCode: null,
      districtCode: null,
      confidence,
      reason:
        specific.length > 0
          ? "Áreas de varios municipios del mismo departamento"
          : `Departamento: ${best.list[0].match.original}`,
    };
  };
}
