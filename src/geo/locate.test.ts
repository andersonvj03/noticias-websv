// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { getGeolocator } from "./geolocate";
import { locateNews } from "./locate";
import type { Resolution } from "./resolve";

const geolocate = getGeolocator();
const hash = "a".repeat(64);

const aiAnswer = (r: Partial<Resolution> | null) =>
  vi.fn(async () =>
    r
      ? ({
          level: "distrito",
          code: "SLV.010.002.003",
          departmentCode: "SLV.010",
          municipalityCode: "SLV.010.002",
          districtCode: "SLV.010.002.003",
          confidence: 0.8,
          reason: "IA",
          ...r,
        } as Resolution)
      : null,
  );

describe("locateNews", () => {
  it("uses the rules and stores the method, codes and a point", async () => {
    const fields = await locateNews(
      { title: "Capturan a mujer en Cojutepeque", summary: null, urlHash: hash },
      geolocate,
    );
    expect(fields).toMatchObject({
      geoLevel: "distrito",
      geoMethod: "gazetteer",
      departmentCode: "SLV.004",
      municipalityCode: "SLV.004.002",
      districtCode: "SLV.004.002.002",
    });
    expect(fields.geom).not.toBeNull();
  });

  it("national items have no point and record which method decided", async () => {
    const fields = await locateNews(
      { title: "Israel cambia de gobierno", summary: null, urlHash: hash },
      geolocate,
    );
    expect(fields).toMatchObject({ geoLevel: "nacional", geoMethod: "gazetteer", geom: null });
  });

  it("asks the AI only when the rules leave it national, within the budget", async () => {
    const ask = aiAnswer({});
    const ai = { geolocate: ask, remaining: 1 };
    const located = await locateNews(
      { title: "Cojutepeque", summary: null, urlHash: hash },
      geolocate,
      ai,
    );
    expect(located.geoMethod).toBe("gazetteer");
    expect(ask).not.toHaveBeenCalled();

    const first = await locateNews(
      { title: "Algo pasó", summary: null, urlHash: hash },
      geolocate,
      ai,
    );
    expect(first).toMatchObject({ geoMethod: "ia", districtCode: "SLV.010.002.003" });
    expect(ai.remaining).toBe(0);

    const second = await locateNews(
      { title: "Otra cosa", summary: null, urlHash: hash },
      geolocate,
      ai,
    );
    expect(second).toMatchObject({ geoMethod: "gazetteer", geoLevel: "nacional" });
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("stays national with the rules' result when the AI fails", async () => {
    const ai = { geolocate: aiAnswer(null), remaining: 5 };
    const fields = await locateNews(
      { title: "Algo pasó", summary: null, urlHash: hash },
      geolocate,
      ai,
    );
    expect(fields).toMatchObject({ geoLevel: "nacional", geoMethod: "gazetteer", geom: null });
  });
});
