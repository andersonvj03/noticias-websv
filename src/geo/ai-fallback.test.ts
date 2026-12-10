// @vitest-environment node
import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { AI_MODEL, AI_TIMEOUT_MS, createAiGeolocator } from "./ai-fallback";
import { allAreas } from "./point";

type ParseFn = (...args: unknown[]) => Promise<unknown>;

function fakeClient(parse: ParseFn) {
  return { messages: { parse: vi.fn(parse) } } as unknown as Anthropic & {
    messages: { parse: ReturnType<typeof vi.fn> };
  };
}

const reply =
  (parsed_output: unknown, stop_reason = "end_turn") =>
  async () => ({
    stop_reason,
    parsed_output,
  });

describe("AI geolocation fallback", () => {
  it("calls Claude Haiku 5.5 with a cached system prompt, low effort and an 8 s timeout", async () => {
    const client = fakeClient(reply({ code: null, confidence: 0.9, reason: "Nacional" }));
    await createAiGeolocator(allAreas(), client)("Titular", null);

    const [params, options] = client.messages.parse.mock.calls[0];
    expect(params.model).toBe(AI_MODEL);
    expect(params.output_config.effort).toBe("low");
    expect(params.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(params.system[0].text).toContain("SLV.010.001.005 | distrito | San Salvador");
    expect(options).toEqual({ timeout: AI_TIMEOUT_MS, maxRetries: 0 });
  });

  it("returns the area when the code exists and confidence is enough", async () => {
    const client = fakeClient(
      reply({ code: "SLV.010.002.003", confidence: 0.8, reason: "Soyapango" }),
    );
    const result = await createAiGeolocator(allAreas(), client)("x", null);
    expect(result).toMatchObject({
      level: "distrito",
      code: "SLV.010.002.003",
      departmentCode: "SLV.010",
      municipalityCode: "SLV.010.002",
      districtCode: "SLV.010.002.003",
      confidence: 0.8,
    });
  });

  it("keeps it national for low confidence or an invented code", async () => {
    for (const parsed of [
      { code: "SLV.010.002.003", confidence: 0.4, reason: "dudoso" },
      { code: "SLV.999", confidence: 0.95, reason: "inventado" },
    ]) {
      const result = await createAiGeolocator(allAreas(), fakeClient(reply(parsed)))("x", null);
      expect(result?.level).toBe("nacional");
    }
  });

  it("returns null on refusal, invalid output, timeout or API error", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const cases: ParseFn[] = [
      reply({ code: "SLV.010", confidence: 1, reason: "" }, "refusal"),
      reply(null),
      async () => {
        throw new Anthropic.APIConnectionTimeoutError();
      },
      async () => {
        throw new Error("network down");
      },
    ];
    for (const parse of cases) {
      expect(await createAiGeolocator(allAreas(), fakeClient(parse))("x", null)).toBeNull();
    }
  });
});
