/**
 * Programs the ingestion in Supabase: pg_cron calls /api/ingest every 5 minutes through
 * pg_net. The URL and CRON_SECRET are stored in Supabase Vault (never in the repo or in
 * the job text). Vercel Hobby only allows daily crons, hence this — see tech-stack.md.
 *
 *   pnpm ingest:schedule                 → create or update the job (production URL)
 *   pnpm ingest:schedule --url <url>     → point it at another deployment
 *   pnpm ingest:schedule --status        → last runs and HTTP responses
 *   pnpm ingest:schedule --remove        → delete the job (secrets stay in Vault)
 */
import postgres from "postgres";
import { getServerEnv } from "../src/lib/env";

const JOB = "ingest-news";
const EVERY_5_MIN = "*/5 * * * *";
const DEFAULT_URL = "https://noticias-websv.vercel.app/api/ingest";
const SECRET_URL = "ingest_url";
const SECRET_TOKEN = "ingest_cron_secret";

const JOB_SQL = `
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = '${SECRET_URL}'),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = '${SECRET_TOKEN}'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );`;

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function upsertSecret(sql: postgres.Sql, name: string, value: string) {
  const [existing] = await sql`select id from vault.secrets where name = ${name}`;
  if (existing) await sql`select vault.update_secret(${existing.id}, ${value}, ${name})`;
  else await sql`select vault.create_secret(${value}, ${name})`;
}

async function main() {
  const env = getServerEnv();
  const sql = postgres(env.DATABASE_URL_DIRECT ?? env.DATABASE_URL, { max: 1, prepare: false });
  try {
    if (process.argv.includes("--status")) {
      const runs = await sql`
        select d.status, d.return_message, d.start_time
        from cron.job_run_details d join cron.job j on j.jobid = d.jobid
        where j.jobname = ${JOB} order by d.start_time desc limit 5`;
      const responses = await sql`
        select status_code, error_msg, left(content, 160) as content, created
        from net._http_response order by created desc limit 5`;
      console.log("Últimas ejecuciones de pg_cron:");
      console.table(runs);
      console.log("Últimas respuestas HTTP (pg_net):");
      console.table(responses);
      return;
    }

    if (process.argv.includes("--remove")) {
      const removed = await sql`select cron.unschedule(jobid) from cron.job where jobname = ${JOB}`;
      console.log(removed.length ? `✓ Tarea ${JOB} eliminada` : `La tarea ${JOB} no existía`);
      return;
    }

    const url = argValue("--url") ?? DEFAULT_URL;
    if (!/^https:\/\/.+\/api\/ingest$/.test(url)) {
      throw new Error(`La URL debe ser https://…/api/ingest (recibido: ${url})`);
    }
    await upsertSecret(sql, SECRET_URL, url);
    await upsertSecret(sql, SECRET_TOKEN, env.CRON_SECRET);
    // cron.schedule with an existing name updates that job.
    await sql`select cron.schedule(${JOB}, ${EVERY_5_MIN}, ${JOB_SQL})`;
    console.log(`✓ pg_cron llamará a ${url} cada 5 minutos (tarea ${JOB}).`);
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error("✗ ingest:schedule —", error instanceof Error ? error.message : error);
  process.exit(1);
});
