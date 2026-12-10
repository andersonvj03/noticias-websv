CREATE TYPE "public"."category" AS ENUM('seguridad', 'politica', 'economia', 'clima', 'transito', 'salud', 'educacion', 'deportes', 'cultura', 'sucesos', 'otros');--> statement-breakpoint
CREATE TYPE "public"."geo_level" AS ENUM('distrito', 'municipio', 'departamento', 'nacional');--> statement-breakpoint
CREATE TYPE "public"."geo_method" AS ENUM('gazetteer', 'ia', 'manual');--> statement-breakpoint
CREATE TABLE "news" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid NOT NULL,
	"url" text NOT NULL,
	"url_hash" text NOT NULL,
	"title" text NOT NULL,
	"summary" text,
	"image_url" text,
	"category" "category" DEFAULT 'otros' NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"detected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"department_code" text,
	"municipality_code" text,
	"district_code" text,
	"geom" geometry(Point, 4326),
	"geo_level" "geo_level" DEFAULT 'nacional' NOT NULL,
	"geo_confidence" real DEFAULT 0 NOT NULL,
	"geo_method" "geo_method",
	"story_id" uuid,
	CONSTRAINT "news_national_without_geom" CHECK (("news"."geo_level" = 'nacional') = ("news"."geom" IS NULL)),
	CONSTRAINT "news_geom_has_department" CHECK ("news"."geom" IS NULL OR "news"."department_code" IS NOT NULL),
	CONSTRAINT "news_level_has_code" CHECK (("news"."geo_level" <> 'distrito' OR "news"."district_code" IS NOT NULL)
        AND ("news"."geo_level" <> 'municipio' OR "news"."municipality_code" IS NOT NULL)),
	CONSTRAINT "news_geo_confidence_range" CHECK ("news"."geo_confidence" BETWEEN 0 AND 1),
	CONSTRAINT "news_summary_length" CHECK (char_length("news"."summary") <= 300)
);
--> statement-breakpoint
ALTER TABLE "news" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"feed_url" text NOT NULL,
	"homepage" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_fetched_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sources_feed_url_unique" UNIQUE("feed_url")
);
--> statement-breakpoint
ALTER TABLE "sources" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "news" ADD CONSTRAINT "news_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "news_url_hash_key" ON "news" USING btree ("url_hash");--> statement-breakpoint
CREATE INDEX "news_geom_idx" ON "news" USING gist ("geom");--> statement-breakpoint
CREATE INDEX "news_published_at_idx" ON "news" USING btree ("published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "news_department_published_idx" ON "news" USING btree ("department_code","published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE POLICY "news_public_read" ON "news" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "sources_public_read_active" ON "sources" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (active);