import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ElectrolyteTopology } from "../allatom/electrolyteData";
import { cellEdgeRadius, cellFill, makeCameraSnapshot, solveCamera } from "../molstar/electrolyteCamera";
import { wideLayers } from "../molstar/electrolyteLayers";
import { buildSmoothedBuckets, decodeKeyframes, interpolateFrame } from "../molstar/electrolyteTrajectory";
import { ION_RADIUS_NM, prepare } from "../molstar/prepareElectrolyte";
import type { CameraSnapshotLike, ResearchLayerSpec } from "../molstar/sceneTypes";

type Point = [number, number, number];

const HALF_FOV = Math.PI / 8;
const DATA = join(process.cwd(), "public/data/multiscale/allatom");
const topology = JSON.parse(readFileSync(join(DATA, "electrolyte.json"), "utf8")) as ElectrolyteTopology;
const frames = decodeKeyframes(
  topology, Uint8Array.from(readFileSync(join(DATA, "electrolyte-frames.bin"))).buffer);
const prepared = prepare(topology, frames);

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: ArrayLike<number>, b: ArrayLike<number>) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: number[]) => a.map((v) => v / Math.hypot(...a));

/** Projects through the snapshot the stage hands to Mol*, not through the solver's own numbers. */
function stage(width: number, height: number) {
  const solved = solveCamera(prepared.cellPacked, prepared.cornersPacked,
                             cellFill(width, height), HALF_FOV, width / height);
  const camera = makeCameraSnapshot({} as CameraSnapshotLike, prepared.cellCenter, solved);
  const back = unit(sub(camera.position, camera.target));
  const right = unit(cross(camera.up, back));
  const up = cross(back, right);
  const project = (point: ArrayLike<number>) => {
    const d = sub(point, camera.position);
    const pxPerNm = height / 2 / (-dot(d, back) * Math.tan(HALF_FOV));
    return { x: width / 2 + dot(d, right) * pxPerNm, y: height / 2 - dot(d, up) * pxPerNm, pxPerNm };
  };
  return { project, edgeRadius: cellEdgeRadius(solved, topology.boxNm[2] / 2, HALF_FOV, height) };
}

describe("whole-cell framing", () => {
  it.each([[980, 836], [960, 532], [390, 420], [390, 312]])("fits a %i x %i stage", (width, height) => {
    const { project, edgeRadius } = stage(width, height);
    const corners = prepared.cellCorners.map(project);
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(width / 2, 0);
    expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(height / 2, 0);

    const lithium = new Set(topology.lithium);
    let clearance = Infinity;
    for (let f = 0; f < frames.length; f += 20) {
      for (let i = 0; i < topology.atomCount; i++) {
        const { x, y, pxPerNm } = project(frames[f].subarray(i * 3, i * 3 + 3));
        const r = (lithium.has(i) ? ION_RADIUS_NM : prepared.bulkRadius(i)) * pxPerNm;
        clearance = Math.min(clearance, x - r, width - x - r, y - r, height - y - r);
      }
    }
    expect(clearance).toBeGreaterThanOrEqual(8);

    // Corners 4 to 7 are the face nearest the camera.
    const widths = corners.slice(4).map((c) => 2 * edgeRadius * c.pxPerNm);
    expect(Math.min(...widths)).toBeGreaterThan(1.7);
    expect(Math.max(...widths)).toBeLessThan(2.4);
  });

  it("closes every corner with a ball as wide as the three edges that meet there", () => {
    const [cell] = wideLayers(topology, prepared, frames[0], 0, 0.01) as [ResearchLayerSpec];
    const ends = cell.primitives.flatMap((p) => (p.kind === "cylinder" ? [p.start, p.end] : []));
    const balls = cell.primitives.flatMap((p) => (p.kind === "sphere" ? [p] : []));
    expect(balls).toHaveLength(8);
    expect(ends).toHaveLength(24);
    for (const ball of balls) {
      expect(ball.radius).toBe(0.01);
      expect(ends.filter((end: Point) => end.every((v, axis) => v === ball.center[axis]))).toHaveLength(3);
    }
  });
});

describe("trajectory", () => {
  it("replays the deltas on the grid and runs the loop back over the same frames", () => {
    const buffer = new ArrayBuffer(6 + 6);
    new Uint16Array(buffer, 0, 3).set([10, 20, 30]);
    new Int8Array(buffer, 6).set([1, -2, 0, 1, -2, 4]);
    const keyframes = decodeKeyframes(
      { atomCount: 1, frameCount: 3, quantization: { offsetNm: -1, scaleNm: 0.5 } } as ElectrolyteTopology,
      buffer);
    expect(keyframes.map((k) => [...k])).toEqual([[4, 9, 14], [4.5, 8, 14], [5, 7, 16]]);

    const scratch = new Float32Array(3);
    expect(interpolateFrame(keyframes, 5, scratch)).toBe(0.5);
    expect([...scratch]).toEqual([4.25, 8.5, 14]);
    expect(interpolateFrame(keyframes, 20, scratch)).toBe(2);
    expect([...scratch]).toEqual([5, 7, 16]);
    expect(interpolateFrame(keyframes, 35, scratch)).toBe(0.5);
  });

  it("holds an ion's colour until the averaged count clears the band edge", () => {
    const counts = (values: number[]) => values.map((n) => [n]);
    const flicker = [4, 4, 4, 5, 4, 5, 4, 5, 4, 4, 4];
    expect(buildSmoothedBuckets(counts(flicker), 0.5).flat()).toEqual(flicker.map(() => 1));
    // Averages of 4.67 on the way up and 4.33 on the way down are past 4.5, but not by the margin.
    expect(buildSmoothedBuckets(counts([4, 4, 5, 5, 5, 5, 4, 4]), 0.5).flat())
      .toEqual([1, 1, 1, 2, 2, 2, 2, 1]);
  });
});
