// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const runIngest = vi.fn();
vi.mock("@/ingest/run", () => ({ runIngest }));
vi.mock("@/db/client", () => ({ getDb: () => ({}) }));
vi.mock("@/ingest/ai", () => ({ aiBudgetFor: async () => null }));

const SECRET = "s".repeat(40);
vi.stubEnv("CRON_SECRET", SECRET);
vi.stubEnv("DATABASE_URL", "postgresql://u:p@localhost:5432/db");
vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role");

const { GET, POST } = await import("./route");
const call = (handler: typeof GET, authorization?: string) =>
  handler(
    new Request("http://localhost/api/ingest", {
      headers: authorization ? { authorization } : {},
    }),
  );

describe("/api/ingest", () => {
  beforeEach(() => {
    runIngest.mockReset().mockResolvedValue({
      startedAt: "2026-12-10T23:00:00.000Z",
      durationMs: 10,
      totals: { inserted: 0, duplicates: 0, errors: 0 },
      sources: [],
    });
    vi.spyOn(console, "info").mockImplementation(() => {});
  });

  it.each([undefined, "Bearer otro", `Bearer ${SECRET}x`, SECRET, `bearer ${SECRET}`])(
    "responds 401 without the right secret (%s)",
    async (authorization) => {
      const res = await call(GET, authorization);
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(runIngest).not.toHaveBeenCalled();
    },
  );

  it("runs the ingestion with the secret, by GET or POST", async () => {
    expect((await call(GET, `Bearer ${SECRET}`)).status).toBe(200);
    const res = await call(POST, `Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect((await res.json()).totals).toEqual({ inserted: 0, duplicates: 0, errors: 0 });
    expect(runIngest).toHaveBeenCalledTimes(2);
  });
});
