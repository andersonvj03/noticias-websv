/**
 * Optional AI fallback for items the rules leave as national (AI_GEOLOCATION_ENABLED=true).
 * Claude Haiku 5.5 picks an area code from the official list or answers national; the output
 * is a JSON object validated with zod. Any failure, refusal or timeout (> 8 s) keeps the item
 * national, so the AI can only add locations, never break ingestion.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { AreaProperties } from "../types/geo";
import { CONFIDENCE_THRESHOLD, type Resolution } from "./resolve";

export const AI_MODEL = "claude-haiku-5-5";
export const AI_TIMEOUT_MS = 8_000;

const answerSchema = z.object({
  /** Area code from the list, or null when the text does not say where it happens in El Salvador. */
  code: z.string().nullable(),
  confidence: z.number(),
  reason: z.string(),
});

export type AiGeolocator = (title: string, summary: string | null) => Promise<Resolution | null>;

/** Static system prompt: identical on every call so it is served from the prompt cache. */
function systemPrompt(areas: AreaProperties[]): string {
  const lines = areas.map((a) => `${a.code} | ${a.level} | ${a.name}`).join("\n");
  return [
    "Clasificas noticias de medios salvadoreños según el lugar de El Salvador donde ocurren.",
    "Responde con el código del área MÁS ESPECÍFICA que el titular o el extracto indiquen de forma explícita (distrito, municipio o departamento).",
    "Responde code = null (noticia nacional) si: ocurre fuera de El Salvador; afecta a todo el país; es sobre instituciones nacionales sin un lugar concreto; o el texto no nombra un lugar salvadoreño. Ante la duda, null: una ubicación equivocada es peor que ninguna.",
    "No uses conocimiento externo para deducir un lugar que el texto no dice (por ejemplo, la sede de una empresa). Nunca inventes códigos: usa solo los de la lista.",
    "confidence va de 0 a 1. reason: una frase corta en español.",
    "",
    "Áreas (código | nivel | nombre). Los códigos de 3 partes son distritos, de 2 municipios y de 1 departamentos:",
    lines,
  ].join("\n");
}

export function createAiGeolocator(
  areas: AreaProperties[],
  client: Anthropic = new Anthropic({ timeout: AI_TIMEOUT_MS, maxRetries: 0 }),
): AiGeolocator {
  const byCode = new Map(areas.map((a) => [a.code, a]));
  const system = systemPrompt(areas);

  return async (title, summary) => {
    try {
      const response = await client.messages.parse(
        {
          model: AI_MODEL,
          max_tokens: 1024,
          output_config: { effort: "low", format: zodOutputFormat(answerSchema) },
          system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
          messages: [
            {
              role: "user",
              content: `Titular: ${title}\nExtracto: ${summary ?? "(sin extracto)"}`,
            },
          ],
        },
        { timeout: AI_TIMEOUT_MS, maxRetries: 0 },
      );
      if (response.stop_reason === "refusal" || !response.parsed_output) return null;

      const { code, confidence: raw, reason } = response.parsed_output;
      const confidence = Math.round(Math.min(1, Math.max(0, raw)) * 100) / 100;
      const area = code ? byCode.get(code) : undefined;
      if (!area || confidence < CONFIDENCE_THRESHOLD) {
        return {
          level: "nacional",
          code: null,
          departmentCode: null,
          municipalityCode: null,
          districtCode: null,
          confidence: area ? confidence : 0,
          reason: `IA: ${reason}`,
        };
      }
      return {
        level: area.level,
        code: area.code,
        departmentCode: area.departmentCode,
        municipalityCode:
          area.level === "distrito"
            ? area.parentCode
            : area.level === "municipio"
              ? area.code
              : null,
        districtCode: area.level === "distrito" ? area.code : null,
        confidence,
        reason: `IA: ${reason}`,
      };
    } catch (error) {
      // Timeouts, rate limits, network or API errors: the item simply stays national.
      const detail =
        error instanceof Anthropic.APIError
          ? `${error.status ?? "sin estado"} ${error.message}`
          : error instanceof Error
            ? error.message
            : String(error);
      console.warn(`[geo:ia] sin respuesta válida: ${detail}`);
      return null;
    }
  };
}
