import { describe, expect, it } from "vitest";
import { WHITE } from "../molstar/appearance";
import { layerBounds } from "../molstar/layers";
import type { ResearchLayer } from "../molstar/sceneTypes";

const atom = (x: number, radius: number, params?: Record<string, unknown>): ResearchLayer => ({
  label: "atom",
  primitives: [{ kind: "sphere", center: [x, 0, 0], radius, color: WHITE }],
  params,
});

describe("layerBounds", () => {
  it("returns null when there is nothing to frame", () => {
    expect(layerBounds([])).toBeNull();
    expect(layerBounds([{ label: "empty", primitives: [] }])).toBeNull();
    expect(layerBounds([
      { label: "empty", centers: new Float32Array(0), radius: 1, color: WHITE },
    ])).toBeNull();
    expect(layerBounds([atom(0, 1, { alpha: 0 })])).toBeNull();
  });

  it("skips a layer below an alpha of 0.02 and counts one at it", () => {
    const near = atom(0, 1);
    expect(layerBounds([near, atom(10, 1, { alpha: 0.019 })])).toEqual({ center: [0, 0, 0], radius: 1 });
    expect(layerBounds([near, atom(10, 1, { alpha: 0.02 })])).toEqual({ center: [5, 0, 0], radius: 6 });
  });

  it("centres on the midpoint of the extremes, not on the centroid", () => {
    const bounds = layerBounds([atom(0, 1), atom(0.1, 1), atom(0.2, 1), atom(10, 1)]);
    expect(bounds?.center[0]).toBeCloseTo(5, 6);
    expect(bounds?.radius).toBeCloseTo(6, 6);
  });

  it("measures impostor spheres and cylinders with their radius", () => {
    expect(layerBounds([
      { label: "spheres", centers: new Float32Array([-4, 0, 0, 4, 0, 0]), radius: 1, color: WHITE },
    ])).toEqual({ center: [0, 0, 0], radius: 5 });
    expect(layerBounds([
      { label: "bonds", starts: new Float32Array([-4, 0, 0]), ends: new Float32Array([4, 0, 0]),
        radius: 0.5, color: WHITE },
    ])).toEqual({ center: [0, 0, 0], radius: 4.5 });
  });
});
