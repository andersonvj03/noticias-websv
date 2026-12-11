import { describe, expect, it } from "vitest";
import { formatAgo, formatClock, formatNewsTime } from "./format-time";

const now = Date.parse("2026-12-11T16:42:30Z"); // 10:42 in El Salvador (UTC−6)

describe("formatNewsTime", () => {
  it("shows the El Salvador clock time, not the reader's", () => {
    expect(formatClock("2026-12-11T16:42:00Z")).toBe("10:42");
    expect(formatClock("2026-12-11T05:07:00Z")).toBe("23:07");
  });

  it("describes how long ago it happened", () => {
    expect(formatAgo("2026-12-11T16:42:10Z", now)).toBe("ahora");
    expect(formatAgo("2026-12-11T16:50:00Z", now)).toBe("ahora");
    expect(formatAgo("2026-12-11T16:30:00Z", now)).toBe("hace 12 min");
    expect(formatAgo("2026-12-11T13:40:00Z", now)).toBe("hace 3 h");
    expect(formatAgo("2026-12-10T10:00:00Z", now)).toBe("hace 1 día");
  });

  it("joins both as in the spec", () => {
    expect(formatNewsTime("2026-12-11T16:30:00Z", now)).toBe("hace 12 min · 10:30");
  });
});
