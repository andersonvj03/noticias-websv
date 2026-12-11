import { z } from "zod";
import type { AreaLevel, AreaProperties } from "../types/geo";
import { foldText } from "./normalize-text";

/** One searchable name. Several entries can share `normalized` ("San Miguel": department and district). */
export interface GazetteerEntry {
  /** As written in the official data or aliases.json (used for capitalization checks). */
  term: string;
  normalized: string;
  code: string;
  level: AreaLevel;
  departmentCode: string;
  municipalityCode: string | null;
  kind: "official" | "variant" | "place";
  /** Needs its department (or a municipio of it) mentioned too. */
  weak: boolean;
  /** Must appear with exactly this capitalization (acronyms like "SS", "MUPI"). */
  exactCase: boolean;
}

const aliasSchema = z.object({
  term: z.string().min(2),
  code: z.string().regex(/^SLV(\.\d{3}){1,3}$/),
  weak: z.boolean().optional(),
  exactCase: z.boolean().optional(),
});

export const aliasesSchema = z.object({
  variants: z.array(aliasSchema),
  places: z.array(aliasSchema).min(50, "Se necesitan al menos 50 lugares de interés"),
  weak: z.array(z.string().min(2)),
});

export type Aliases = z.infer<typeof aliasesSchema>;

const levelOfCode = (code: string): AreaLevel =>
  (["departamento", "municipio", "distrito"] as const)[code.split(".").length - 2];

/**
 * Builds the gazetteer from the generated areas (public/geo) and data/geo/aliases.json.
 * Throws if an alias points to a code that does not exist.
 */
export function buildGazetteer(areas: AreaProperties[], rawAliases: unknown): GazetteerEntry[] {
  const aliases = aliasesSchema.parse(rawAliases);
  const byCode = new Map(areas.map((a) => [a.code, a]));
  const weakNames = new Set(aliases.weak.map(foldText));
  const unknownWeak = [...weakNames].filter((n) => !areas.some((a) => foldText(a.name) === n));
  if (unknownWeak.length)
    throw new Error(`Nombres débiles que no existen: ${unknownWeak.join(", ")}`);

  const entry = (
    term: string,
    area: AreaProperties,
    kind: GazetteerEntry["kind"],
    weak: boolean,
    exactCase = false,
  ): GazetteerEntry => ({
    term,
    normalized: foldText(term),
    code: area.code,
    level: area.level,
    departmentCode: area.departmentCode,
    municipalityCode:
      area.level === "distrito" ? area.parentCode : area.level === "municipio" ? area.code : null,
    kind,
    weak,
    exactCase,
  });

  const entries = areas.map((a) => entry(a.name, a, "official", weakNames.has(foldText(a.name))));
  for (const [kind, list] of [
    ["variant", aliases.variants],
    ["place", aliases.places],
  ] as const) {
    for (const alias of list) {
      const area = byCode.get(alias.code);
      if (!area || levelOfCode(alias.code) !== area.level) {
        throw new Error(`«${alias.term}» apunta a un código inexistente: ${alias.code}`);
      }
      entries.push(entry(alias.term, area, kind, alias.weak ?? false, alias.exactCase ?? false));
    }
  }
  return entries.sort(
    (a, b) => a.normalized.localeCompare(b.normalized) || a.code.localeCompare(b.code),
  );
}
