// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { describe, expect, it } from "vitest";
import type { AreaCollection } from "@/types/geo";
import { pointFor } from "./point";

const load = (file: string): AreaCollection =>
  JSON.parse(readFileSync(`public/geo/${file}.json`, "utf8"));
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

describe("pointFor", () => {
  it("is deterministic for the same article", () => {
    expect(pointFor("SLV.010.001.005", hash("a"))).toEqual(pointFor("SLV.010.001.005", hash("a")));
    expect(pointFor("SLV.010.001.005", hash("a"))).not.toEqual(
      pointFor("SLV.010.001.005", hash("b")),
    );
  });

  it.each(["departamentos", "municipios", "distritos"])(
    "always falls inside the polygon of every area (%s)",
    (file) => {
      for (const feature of load(file).features) {
        for (const seed of ["uno", "dos", "tres", "cuatro", "cinco"]) {
          const p = pointFor(feature.properties.code, hash(`${seed}-${feature.properties.code}`))!;
          expect(booleanPointInPolygon([p.x, p.y], feature.geometry)).toBe(true);
        }
      }
    },
  );

  it("returns null for an unknown code", () => {
    expect(pointFor("SLV.099", hash("x"))).toBeNull();
  });
});
