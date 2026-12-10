import { readFileSync } from "node:fs";
import { z } from "zod";
import type { Geolocator, Resolution } from "../resolve";

const LABELED_FILE = "src/geo/eval/labeled.jsonl";

/** Thresholds from spec 005. */
export const THRESHOLDS = { minItems: 150, minPrecision: 0.9, maxDepartmentErrorRate: 0.05 };

const labeledSchema = z.object({
  id: z.string(),
  source: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  expected: z.union([
    z.object({ level: z.literal("nacional"), code: z.null() }),
    z.object({
      level: z.enum(["departamento", "municipio", "distrito"]),
      code: z.string().regex(/^SLV(\.\d{3}){1,3}$/),
    }),
  ]),
  note: z.string().optional(),
});
export type LabeledItem = z.infer<typeof labeledSchema>;

export function loadLabeled(file = LABELED_FILE): LabeledItem[] {
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line, i) => {
      const parsed = labeledSchema.safeParse(JSON.parse(line));
      if (!parsed.success) throw new Error(`${file}:${i + 1} — ${parsed.error.message}`);
      return parsed.data;
    });
}

export type Outcome =
  | "correct" // same area, or a coarser one that contains it
  | "national-ok" // both national
  | "missed" // labeled with a place, predicted national (not on the map: safe)
  | "false-positive" // labeled national, put on the map
  | "wrong-department"
  | "wrong-area"; // right department, wrong or over-specific area

export interface ItemResult {
  item: LabeledItem;
  predicted: Resolution;
  outcome: Outcome;
}

export interface EvalReport {
  results: ItemResult[];
  total: number;
  labeledLocated: number;
  predictedLocated: number;
  correct: number;
  /** Correct among the items put on the map. */
  precision: number;
  /** Items on the map in the wrong department (or that should not be on it). */
  departmentErrorRate: number;
  /** Labeled places that were found. */
  recall: number;
  passes: boolean;
}

function outcomeOf(item: LabeledItem, predicted: Resolution): Outcome {
  const expected = item.expected;
  if (predicted.level === "nacional")
    return expected.level === "nacional" ? "national-ok" : "missed";
  if (expected.level === "nacional") return "false-positive";
  if (expected.code.slice(0, 7) !== predicted.departmentCode) return "wrong-department";
  return expected.code.startsWith(predicted.code!) ? "correct" : "wrong-area";
}

export function evaluate(items: LabeledItem[], geolocate: Geolocator): EvalReport {
  const results = items.map((item) => {
    const predicted = geolocate(item.title, item.summary);
    return { item, predicted, outcome: outcomeOf(item, predicted) };
  });
  const count = (...outcomes: Outcome[]) =>
    results.filter((r) => outcomes.includes(r.outcome)).length;
  const predictedLocated = results.filter((r) => r.predicted.level !== "nacional").length;
  const labeledLocated = results.filter((r) => r.item.expected.level !== "nacional").length;
  const correct = count("correct");
  const precision = predictedLocated ? correct / predictedLocated : 1;
  const departmentErrorRate = predictedLocated
    ? count("wrong-department", "false-positive") / predictedLocated
    : 0;
  const recall = labeledLocated ? correct / labeledLocated : 1;

  return {
    results,
    total: items.length,
    labeledLocated,
    predictedLocated,
    correct,
    precision,
    departmentErrorRate,
    recall,
    passes:
      items.length >= THRESHOLDS.minItems &&
      precision >= THRESHOLDS.minPrecision &&
      departmentErrorRate < THRESHOLDS.maxDepartmentErrorRate,
  };
}

const pct = (n: number) => `${(n * 100).toFixed(1)} %`;

export function formatReport(report: EvalReport, all = false): string {
  const lines = [
    `Conjunto etiquetado: ${report.total} noticias (${report.labeledLocated} con ubicación)`,
    `En el mapa: ${report.predictedLocated} · correctas: ${report.correct}`,
    `Precisión en el mapa: ${pct(report.precision)} (mínimo ${pct(THRESHOLDS.minPrecision)})`,
    `Errores de departamento: ${pct(report.departmentErrorRate)} (máximo ${pct(THRESHOLDS.maxDepartmentErrorRate)})`,
    `Recobrado: ${pct(report.recall)} (informativo)`,
    report.passes ? "✓ Cumple los umbrales" : "✗ No cumple los umbrales",
    "",
  ];
  for (const r of report.results) {
    if (!all && (r.outcome === "correct" || r.outcome === "national-ok")) continue;
    const expected = r.item.expected.code ?? "nacional";
    const got = r.predicted.code ?? "nacional";
    lines.push(
      `[${r.outcome}] ${r.item.id} esperado ${expected} · obtenido ${got} (${r.predicted.confidence}) — ${r.predicted.reason}`,
      `    ${r.item.title}`,
    );
  }
  return lines.join("\n");
}
