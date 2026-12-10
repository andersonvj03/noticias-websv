-- 0000_init: enable PostGIS (news locations are stored as geometry(Point, 4326) from feature 003).
-- On Supabase, extensions live in the "extensions" schema.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
