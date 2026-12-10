-- Publish INSERTs on news through Supabase Realtime (used by feature 006).
-- Realtime respects RLS: clients with the anon key only receive rows they can SELECT.
ALTER PUBLICATION supabase_realtime ADD TABLE "public"."news";
