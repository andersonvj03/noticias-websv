import gazetteerFile from "../../data/geo/gazetteer.json";
import stoplistFile from "../../data/geo/stoplist.json";
import type { GazetteerEntry } from "./gazetteer";
import { createMatcher, stoplistSchema } from "./match";
import { createResolver, type Geolocator } from "./resolve";

export { CONFIDENCE_THRESHOLD, type Resolution } from "./resolve";

let cached: Geolocator | null = null;

/** Rule-based geolocator built from data/geo/gazetteer.json and data/geo/stoplist.json. */
export function getGeolocator(): Geolocator {
  cached ??= createResolver(
    createMatcher(gazetteerFile as GazetteerEntry[], stoplistSchema.parse(stoplistFile)),
  );
  return cached;
}
