import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/db/client";
import { aiBudgetFor } from "@/ingest/ai";
import { runIngest } from "@/ingest/run";
import { getServerEnv } from "@/lib/env";

/** Feeds are fetched with a 10 s timeout and 4 at a time; a run should stay well below this. */
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

/** Constant-time comparison so the secret cannot be guessed from response times. */
function isAuthorized(request: Request): boolean {
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${getServerEnv().CRON_SECRET}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/**
 * Runs one ingestion. Called every 5 minutes by pg_cron in Supabase (`pnpm ingest:schedule`)
 * with `Authorization: Bearer <CRON_SECRET>`; anyone else gets 401.
 */
async function handle(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "No autorizado" }, { status: 401, headers: NO_STORE });
  }
  const db = getDb();
  const report = await runIngest({ db, ai: await aiBudgetFor(db, getServerEnv(), new Date()) });
  console.info(
    "[ingest]",
    JSON.stringify({
      durationMs: report.durationMs,
      ...report.totals,
      sources: report.sources.map((s) => `${s.slug}:${s.status}:+${s.inserted}`),
    }),
  );
  return Response.json(report, { headers: NO_STORE });
}

export const GET = handle;
export const POST = handle;
