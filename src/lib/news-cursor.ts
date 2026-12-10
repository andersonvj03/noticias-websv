import { z } from "zod";

/**
 * Keyset pagination cursor: the (published_at, id) of the last item returned.
 * `publishedAt` keeps Postgres' text form (microsecond precision) so no row is skipped
 * or repeated when two items share the same millisecond.
 */
export interface NewsCursor {
  publishedAt: string;
  id: string;
}

const cursorSchema = z.object({
  publishedAt: z.string().min(1).max(64),
  id: z.uuid(),
});

export function encodeCursor(cursor: NewsCursor): string {
  return Buffer.from(JSON.stringify([cursor.publishedAt, cursor.id])).toString("base64url");
}

/** Returns `null` for anything that is not a cursor produced by `encodeCursor`. */
export function decodeCursor(value: string): NewsCursor | null {
  try {
    const raw: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (!Array.isArray(raw) || raw.length !== 2) return null;
    const parsed = cursorSchema.safeParse({ publishedAt: raw[0], id: raw[1] });
    if (!parsed.success || Number.isNaN(Date.parse(parsed.data.publishedAt))) return null;
    return parsed.data;
  } catch {
    return null;
  }
}
