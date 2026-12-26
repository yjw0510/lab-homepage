import { describe, expect, it } from "vitest";
import scf from "../../../../public/data/multiscale/dft/scf.json";
import {
  parseScfConvergence,
  parseScfPlotData,
  SCF_FALLBACK,
  SCF_PLOT_FALLBACK,
} from "./scfData";

describe("SCF fallback", () => {
  it("is sampled from the shipped run", () => {
    const run = new Map(scf.trajectory.map((point) => [point.iteration, point.deltaE]));
    for (const { iteration, deltaE } of SCF_FALLBACK.trajectory) {
      expect(run.has(iteration)).toBe(true);
      expect(run.get(iteration)).toBe(deltaE);
    }
    expect(SCF_FALLBACK.threshold).toBe(scf.threshold);
  });

  it("gives the rail plot the same points without the undefined first change", () => {
    expect(SCF_PLOT_FALLBACK.trajectory).toBe(SCF_FALLBACK.trajectory);
    expect(SCF_PLOT_FALLBACK.deltaE).toEqual(
      SCF_FALLBACK.trajectory.slice(1).map((point) => point.deltaE),
    );
  });
});

describe("scf.json responses", () => {
  it("reads the shipped file in both charts", () => {
    expect(parseScfConvergence(scf)).toEqual({ trajectory: scf.trajectory, threshold: scf.threshold });
    expect(parseScfPlotData(scf)).toBe(scf);
  });

  it("requires a complete trajectory only for the mechanism panel", () => {
    const deltaOnly = { deltaE: [1, 0.1], threshold: 1e-8 };
    expect(parseScfPlotData(deltaOnly)).toBe(deltaOnly);
    expect(parseScfConvergence(deltaOnly)).toBeNull();
  });

  it("requires deltaE only for the rail plot", () => {
    const trajectoryOnly = { trajectory: [{ iteration: 1, deltaE: null }], threshold: 1e-8 };
    expect(parseScfConvergence(trajectoryOnly)).toEqual(trajectoryOnly);
    expect(parseScfPlotData(trajectoryOnly)).toBeNull();
  });

  it("rejects malformed responses", () => {
    for (const response of [null, undefined, {}, { deltaE: [1], trajectory: [] }]) {
      expect(parseScfConvergence(response)).toBeNull();
      expect(parseScfPlotData(response)).toBeNull();
    }
    expect(
      parseScfConvergence({ trajectory: [{ iteration: 1, deltaE: "1" }], threshold: 1e-8 }),
    ).toBeNull();
  });
});
