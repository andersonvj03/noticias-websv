import { describe, expect, it } from "vitest";
import { getServerEnv } from "./env";
import { ConfigError } from "./errors";

const valid = {
  DATABASE_URL: "postgresql://user:pass@localhost:6543/postgres",
  SUPABASE_SERVICE_ROLE_KEY: "service-role",
  CRON_SECRET: "x".repeat(32),
};

describe("getServerEnv", () => {
  it("parses a valid environment and defaults AI geolocation to off", () => {
    const env = getServerEnv(valid);
    expect(env.AI_GEOLOCATION_ENABLED).toBe(false);
  });

  it("rejects a missing DATABASE_URL with a ConfigError", () => {
    expect(() => getServerEnv({ ...valid, DATABASE_URL: undefined })).toThrow(ConfigError);
  });

  it("rejects a short CRON_SECRET", () => {
    expect(() => getServerEnv({ ...valid, CRON_SECRET: "short" })).toThrow(/CRON_SECRET/);
  });

  it("requires an API key when AI geolocation is enabled", () => {
    expect(() => getServerEnv({ ...valid, AI_GEOLOCATION_ENABLED: "true" })).toThrow(
      /ANTHROPIC_API_KEY/,
    );
    expect(
      getServerEnv({ ...valid, AI_GEOLOCATION_ENABLED: "true", ANTHROPIC_API_KEY: "k" })
        .AI_GEOLOCATION_ENABLED,
    ).toBe(true);
  });
});
