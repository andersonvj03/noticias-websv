import { z } from "zod";
import catalog from "../../data/sources.json";

/** One outlet in data/sources.json. `robots` and `terms` record what was reviewed. */
export const sourceEntrySchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: z.string().min(1),
  feedUrl: z.url({ protocol: /^https$/ }),
  homepage: z.url({ protocol: /^https$/ }),
  active: z.boolean(),
  /** Adds a changing query parameter because the outlet's CDN may serve a stale feed. */
  cacheBust: z.boolean().optional(),
  robots: z.string().min(1),
  terms: z.string().min(1),
});

export type SourceEntry = z.infer<typeof sourceEntrySchema>;

const catalogSchema = z.object({
  sources: z
    .array(sourceEntrySchema)
    .min(1)
    .refine((list) => new Set(list.map((s) => s.slug)).size === list.length, "slugs repetidos")
    .refine((list) => new Set(list.map((s) => s.feedUrl)).size === list.length, "feeds repetidos"),
});

/** The validated catalog. Throws at startup if data/sources.json is malformed. */
export function loadCatalog(raw: unknown = catalog): SourceEntry[] {
  return catalogSchema.parse(raw).sources;
}
