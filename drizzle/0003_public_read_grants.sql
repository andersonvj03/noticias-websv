-- Table privileges for the public roles. This Supabase project does not grant them by
-- default on new tables, and RLS policies only filter rows a role is already allowed to read.
-- Read-only on purpose: only the server (postgres / service_role) writes.
REVOKE ALL ON TABLE "public"."news", "public"."sources" FROM "anon", "authenticated";--> statement-breakpoint
GRANT SELECT ON TABLE "public"."news", "public"."sources" TO "anon", "authenticated";
