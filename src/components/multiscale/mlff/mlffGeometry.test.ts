import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  angleArc,
  angleDegrees,
  buildArrangements,
  buildNeighborhood,
  CENTER_CARBON,
  mostPerpendicularOxygen,
} from "./mlffGeometry";
import type { MlffSceneData, MlffSystemData, Vec3 } from "./mlffTypes";

const PUBLIC = resolve(__dirname, "../../../../public");
const read = <T>(path: string) => JSON.parse(readFileSync(resolve(PUBLIC, path), "utf8")) as T;

const scenes = read<MlffSceneData>("figures/mlff-scenes/scenes.json");
const system = read<MlffSystemData & { subsets: { local_core: { indices: number[] } } }>("data/multiscale/mlff/system.json");
const hood = buildNeighborhood(system, scenes.waterView);

describe("the geometry the renders were made from", () => {
  // The renders are pictures of these files. If the data are generated again, the pictures no
  // longer show them and have to be made again too.
  it("holds the caffeine frames of the all-atom trajectory", () => {
    const page = read<{ pages: Array<{ id: string; primaryMotionIndices: number[]; frames: Array<{ frame: number; timePs: number; atoms: Vec3[] }> }> }>(
      "data/multiscale/allatom/trajectory.json",
    ).pages.find(({ id }) => id === "A1_resolution")!;
    expect(scenes.elements).toEqual(read<{ elements: string[] }>("data/multiscale/allatom/molecule.json").elements);
    for (const shown of scenes.frames) {
      const source = page.frames.find(({ frame }) => frame === shown.frame)!;
      expect(shown.timePs).toBe(source.timePs);
      expect(shown.atoms).toEqual(page.primaryMotionIndices.map((index) => source.atoms[index]));
    }
  });

  it.each(["moleculeView", "waterView"] as const)("turns without stretching: %s", (name) => {
    const view = scenes[name];
    view.forEach((a, i) => view.forEach((b, j) => {
      expect(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]).toBeCloseTo(i === j ? 1 : 0, 12);
    }));
  });
});

describe("buildArrangements", () => {
  it("puts the centre carbon at the origin and keeps distances", () => {
    for (const atoms of buildArrangements(scenes)) {
      expect(atoms[CENTER_CARBON]).toMatchObject({ element: "C", distance: 0 });
      for (const { x, y, z, distance } of atoms) expect(Math.hypot(x, y, z)).toBeCloseTo(distance, 10);
    }
  });
});

describe("buildNeighborhood", () => {
  it("finds the same atoms as the data set's own local core", () => {
    expect([hood.center, ...hood.neighbors].map(({ index }) => index).sort((a, b) => a - b))
      .toEqual([...system.subsets.local_core.indices].sort((a, b) => a - b));
    expect(hood.center.element).toBe("Na");
  });

  it("orders neighbours by distance and keeps only broken waters outside", () => {
    const distances = hood.neighbors.map(({ distance }) => distance);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(distances.at(-1)).toBeLessThanOrEqual(hood.cutoff);
    expect(hood.outside.map(({ index }) => index)).toEqual([23, 24, 52]);
  });

  it("measures the angle in space", () => {
    expect(mostPerpendicularOxygen(hood, 0)).toBe(1);
    expect(angleDegrees(hood.cosines[0][1])).toBeCloseTo(87.0733, 4);
    hood.cosines.forEach((row, j) => row.forEach((cosine, k) => {
      expect(cosine).toBeCloseTo(j === k ? 1 : hood.cosines[k][j], 12);
    }));
  });

  it("draws the arc from one direction to the other", () => {
    const [a, b] = hood.neighbors;
    const arc = angleArc(a, b, hood.cosines[0][1]);
    const reach = 0.5 * a.distance;
    expect(arc[0][0]).toBeCloseTo((reach * a.x) / a.distance, 10);
    expect(arc.at(-1)![1]).toBeCloseTo((reach * b.y) / b.distance, 10);
  });

  it("keeps every force arrow visible and off the other balls", () => {
    const atoms = [hood.center, ...hood.neighbors];
    for (const atom of atoms) {
      const { dx, dy, length } = atom.force;
      expect(length).toBeGreaterThan(0.25);
      for (const other of atoms.filter(({ index }) => index !== atom.index)) {
        const x = other.x - atom.x;
        const y = other.y - atom.y;
        const along = Math.min(atom.radius + length, Math.max(atom.radius, x * dx + y * dy));
        expect(Math.hypot(x - along * dx, y - along * dy) - other.radius).toBeGreaterThan(0.15);
      }
    }
  });
});
