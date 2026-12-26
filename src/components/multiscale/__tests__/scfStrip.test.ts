import { describe, expect, it } from "vitest";
import scf from "../../../../public/data/multiscale/dft/scf.json";
import { energyLatex } from "../EnergyValue";
import { parseScfSnapshots } from "../scfSnapshots";
import { scfStripGeometry } from "../scfStripGeometry";

const { trajectory, threshold } = scf;
const COUNT = trajectory.length;

describe("the density run in scf.json", () => {
  it("converges at its last update and not at the ones that come close", () => {
    expect(parseScfSnapshots(scf)).toEqual({ snapshots: scf.snapshots, convergedFrom: COUNT - 1 });
  });

  it("is never called converged without a change below the threshold", () => {
    const unfinished = { ...scf, trajectory: trajectory.slice(0, -1) };
    expect(parseScfSnapshots(unfinished)?.convergedFrom).toBe(COUNT);
    expect(parseScfSnapshots({ ...scf, threshold: undefined })?.convergedFrom).toBe(COUNT);
  });

  it("is rejected without snapshots, and drops the ones it cannot number", () => {
    expect(parseScfSnapshots(null)).toBeNull();
    expect(parseScfSnapshots({ threshold })).toBeNull();
    expect(parseScfSnapshots({ snapshots: [null, { index: 0 }, scf.snapshots[0]] })?.snapshots)
      .toEqual([scf.snapshots[0]]);
  });
});

describe("the strip's coordinates", () => {
  const box = { trajectory, count: COUNT, from: 63, to: 695, top: 44, base: 115 };

  it("puts the first and the last update on the ends of the slider", () => {
    const { x } = scfStripGeometry(box);
    expect(x(0)).toBe(box.from);
    expect(x(COUNT - 1)).toBe(box.to);
  });

  it.each([1, 0.5])("keeps every update within half a device pixel of its place, at %f CSS px a pixel", (pixel) => {
    const { x, pitch } = scfStripGeometry({ ...box, pixel });
    for (let index = 0; index < COUNT; index += 1) {
      expect(Math.abs(x(index) - (box.from + index * pitch))).toBeLessThanOrEqual(pixel / 2 + 1e-9);
      expect((x(index) / pixel) % 1).toBe(0);
    }
  });

  it("labels the threshold and keeps every change between the top and the axis", () => {
    const { y, decades } = scfStripGeometry(box);
    expect(decades).toEqual([4, 0, -4, -8]);
    expect(decades.map((exponent) => 10 ** exponent)).toContain(threshold);
    for (const { deltaE } of trajectory) {
      if (deltaE === null) continue;
      expect(y(deltaE)).toBeGreaterThan(box.top);
      expect(y(deltaE)).toBeLessThan(box.base);
    }
    expect(y(threshold)).toBeLessThan(y(trajectory[COUNT - 1].deltaE as number));
  });
});

describe("an energy as text", () => {
  it.each([
    [1e-8, "10^{-8}"], [1.6e-9, "1.6\\times 10^{-9}"], [1.1074621413, "1.107"],
    [1275.8398222322, "1.276\\times 10^{3}"], [54.5315939654, "54.53"], [0.0004108246, "4.108\\times 10^{-4}"],
  ])("writes %f as %s", (energy, latex) => {
    expect(energyLatex(energy)).toBe(latex);
  });
});
