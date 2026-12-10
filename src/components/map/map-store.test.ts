import { beforeEach, describe, expect, it } from "vitest";
import { useMapStore } from "./map-store";

const sanSalvador = {
  code: "SLV.010",
  name: "San Salvador",
  level: "departamento" as const,
  bbox: [-89.3, 13.6, -89.0, 13.9] as [number, number, number, number],
};

describe("map-store", () => {
  beforeEach(() => useMapStore.setState({ selectedArea: null, viewport: null }));

  it("selects an area and clears it to return to the whole country", () => {
    useMapStore.getState().selectArea(sanSalvador);
    expect(useMapStore.getState().selectedArea?.name).toBe("San Salvador");
    useMapStore.getState().selectArea(null);
    expect(useMapStore.getState().selectedArea).toBeNull();
  });

  it("stores the viewport", () => {
    useMapStore.getState().setViewport({ lng: -88.9, lat: 13.8, zoom: 8 });
    expect(useMapStore.getState().viewport).toEqual({ lng: -88.9, lat: 13.8, zoom: 8 });
  });
});
