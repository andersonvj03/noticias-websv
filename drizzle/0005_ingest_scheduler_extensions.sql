-- Extensions used to call /api/ingest every 5 minutes from the database (feature 004):
-- pg_cron schedules the job and pg_net makes the HTTP request. The job itself and its
-- secrets (in Supabase Vault) are created by `pnpm ingest:schedule`, not by migrations.
CREATE EXTENSION IF NOT EXISTS pg_cron;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
