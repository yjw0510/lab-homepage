import { describe, expect, it } from "vitest";
import { measureCollectiveBounds } from "../collectiveBounds";
import { loopPhase, morphAppearance } from "../pages/morphTimeline";

describe("the mapping loop", () => {
  it("holds the atoms, morphs, holds the beads and returns within 8.3 s", () => {
    expect([0, 499, 2400, 4300, 7299, 7800].map(loopPhase)).toEqual([0, 0, 0.5, 1, 1, 0.5]);
    expect(loopPhase(8300 + 2400)).toBeCloseTo(0.5);
  });

  it("starts as atoms alone and ends as beads over a faint skeleton", () => {
    expect(morphAppearance(0.18)).toEqual({ atomOpacity: 1, atomScale: 1, bondOpacity: 0.8, beadOpacity: 0, beadRadius: 0.075 });
    const end = morphAppearance(1);
    expect(end.atomOpacity).toBeCloseTo(0.12);
    expect(end.atomScale).toBeCloseTo(0.26);
    expect(end.bondOpacity).toBeCloseTo(0.304);
    expect(end.beadOpacity).toBeCloseTo(0.96);
    expect(end.beadRadius).toBeCloseTo(0.15);
  });
});

describe("the bounds of the painted cloud", () => {
  it("are centred on the extremes, not on the average bead", () => {
    const beads = new Float32Array([0, 0, 0, 1, 0, 0, 1, 0, 0, 9, 4, 0]);
    expect(measureCollectiveBounds(beads, 4)).toEqual({ center: [4.5, 2, 0], radius: Math.hypot(4.5, 2) });
  });
});
