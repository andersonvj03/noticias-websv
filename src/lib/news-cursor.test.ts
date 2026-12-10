import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor } from "./news-cursor";

describe("news cursor", () => {
  it("round-trips the published_at text and id", () => {
    const cursor = { publishedAt: "2026-12-10T17:00:00.123456Z", id: crypto.randomUUID() };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it.each([
    "",
    "%%%",
    Buffer.from("{}").toString("base64url"),
    Buffer.from(JSON.stringify(["2026-12-10T17:00:00Z", "no-uuid"])).toString("base64url"),
    Buffer.from(JSON.stringify(["no es fecha", crypto.randomUUID()])).toString("base64url"),
  ])("rejects %j", (value) => {
    expect(decodeCursor(value)).toBeNull();
  });
});
