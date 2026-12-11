import { createAiGeolocator } from "../geo/ai-fallback";
import { AI_DAILY_LIMIT, type AiBudget } from "../geo/locate";
import { allAreas } from "../geo/point";
import type { Queryable } from "../db/types";
import type { ServerEnv } from "../lib/env";
import { aiCallsToday } from "./persist";

/** AI calls allowed in one run: keeps a run well inside the 60 s function limit (8 s timeout each). */
export const AI_CALLS_PER_RUN = 6;

/**
 * The AI fallback for one ingestion run, or null when AI_GEOLOCATION_ENABLED is false or
 * today's limit is used up.
 */
export async function aiBudgetFor(
  db: Queryable,
  env: ServerEnv,
  now: Date,
): Promise<AiBudget | null> {
  if (!env.AI_GEOLOCATION_ENABLED) return null;
  const remaining = Math.min(AI_CALLS_PER_RUN, AI_DAILY_LIMIT - (await aiCallsToday(db, now)));
  return remaining > 0 ? { geolocate: createAiGeolocator(allAreas()), remaining } : null;
}
