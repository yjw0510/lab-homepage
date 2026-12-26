import { describe, expect, it } from "vitest";
import { cameraActionsFor, canZoom, magnificationAfter, MAX_MAGNIFICATION, MIN_MAGNIFICATION } from "../cameraZoom";
import { getViewSpec } from "../multiscaleViewSchedule";

describe("the magnification beside the camera buttons", () => {
  it("walks the same ladder as the DFT and meso cameras and stops with it", () => {
    for (const level of ["dft", "meso"] as const) {
      const ladder = getViewSpec(level, 0).zoomLadder;
      let magnification = 1;
      for (let rung = ladder.indexOf(1) - 1; rung >= 0; rung -= 1) {
        expect(canZoom(level, magnification, "zoomIn")).toBe(true);
        magnification = magnificationAfter(level, magnification, "zoomIn");
        expect(magnification).toBeCloseTo(1 / ladder[rung]);
      }
      expect(magnification).toBeCloseTo(MAX_MAGNIFICATION);
      expect(canZoom(level, magnification, "zoomIn")).toBe(false);
      for (let press = 0; press < ladder.length; press += 1) {
        magnification = magnificationAfter(level, magnification, "zoomOut");
      }
      expect(magnification).toBeCloseTo(MIN_MAGNIFICATION);
      expect(canZoom(level, magnification, "zoomOut")).toBe(false);
      expect(magnificationAfter(level, magnification, "reset")).toBe(1);
    }
  });

  it("offers Fit where it differs from Reset, and nothing on the MLFF drawings", () => {
    expect(cameraActionsFor("dft")).toContain("fit");
    expect(cameraActionsFor("meso")).not.toContain("fit");
    expect(cameraActionsFor("mlff")).toEqual([]);
  });
});
