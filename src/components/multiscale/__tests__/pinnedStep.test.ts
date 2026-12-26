import { describe, expect, it } from "vitest";
import { CHOREOGRAPHY } from "../levelData";
import { getStepContext, parseInitialStep } from "../pinnedStep";
import { getScrollState, globalStepFromLevel, LEVELS, TOTAL_STEPS } from "../scrollState";

describe("the step a link opens", () => {
  it.each([
    [null, 0], ["", 0], ["0", 0], ["3", 3], ["3.9", 3], ["7", 7], ["8", 7], ["-2", 0], ["two", 0], ["Infinity", 0],
  ])("reads ?step=%s as %i", (raw, step) => {
    expect(parseInitialStep(raw)).toBe(step);
  });
});

describe("the eight steps", () => {
  it("agree between the progress, the level index and the copy", () => {
    for (let step = 0; step < TOTAL_STEPS; step += 1) {
      const state = getScrollState((step + 0.8) / TOTAL_STEPS);
      const context = getStepContext(step);
      expect(globalStepFromLevel(state.levelIndex, state.step)).toBe(step);
      expect(context?.level).toBe(LEVELS[state.levelIndex]);
      expect(context?.step).toBe(state.step);
      expect(context?.config).toBe(CHOREOGRAPHY[state.level].steps[state.step]);
    }
  });

  it("end at the first and the last", () => {
    expect(getStepContext(-1)).toBeNull();
    expect(getStepContext(TOTAL_STEPS)).toBeNull();
  });
});
