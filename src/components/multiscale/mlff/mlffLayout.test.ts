import { describe, expect, it } from "vitest";
import { STAGE_INSET, stageLayout, stageShape } from "./mlffLayout";
import { reachLayout } from "./ReachChart";

describe("stageLayout", () => {
  it("fills the stage from inset to inset in whole pixels", () => {
    for (let stageWidth = 600; stageWidth <= 1920; stageWidth += 1) {
      const { width, gap } = stageLayout(stageWidth, 700, false, true);
      expect(2 * STAGE_INSET + 3 * (width + 2) + 2 * gap).toBe(stageWidth);
      expect(Number.isInteger(width) && Number.isInteger(gap)).toBe(true);
      expect(gap).toBeGreaterThanOrEqual(44);
      expect(gap).toBeLessThanOrEqual(46);
    }
  });

  it("stacks only where the page scrolls and three panels do not fit", () => {
    expect(stageShape(390, null).stacked).toBe(true);
    expect(stageShape(768, null).stacked).toBe(false);
    expect(stageShape(600, 500)).toEqual({ stacked: false, height: 500 });
  });
});

describe("reachLayout", () => {
  const trace = { scale: 12, width: 96, height: 80, middle: { x: 0, y: 0 } };

  it.each([[272, 420], [152, 420], [340, 520]])("orders the three ranges at %i×%i", (width, height) => {
    const layout = stageLayout(3 * (width + 2) + 136, 600, false, true);
    const { left, right, top, bottom, entry, ranges } = reachLayout(width, height, trace, layout);
    const [dft, mlff, classical] = ranges;
    // DFT stays on top and reaches the least; the learned model overlaps both in reach.
    expect(dft.y2).toBeLessThan(mlff.y1);
    expect(mlff.y2).toBeLessThan(classical.y1);
    expect(dft.x2).toBeLessThan(mlff.x2);
    expect(mlff.x2).toBeLessThan(classical.x2);
    expect(mlff.x1).toBeLessThan(dft.x2);
    expect(classical.x1).toBeLessThan(mlff.x2);
    expect(entry).toBeCloseTo((mlff.y1 + mlff.y2) / 2, 10);
    for (const { x1, y1, x2, y2 } of ranges) {
      expect(x1).toBeGreaterThan(left);
      expect(x2).toBeLessThan(right);
      expect(y1).toBeGreaterThan(top);
      expect(y2).toBeLessThan(bottom);
    }
  });
});
