import { Vec3 } from "molstar/lib/mol-math/linear-algebra.js";
import { LINE } from "@/lib/lineWeight";
import type { CameraSnapshotLike } from "./sceneTypes";

/**
 * The direction the camera looks from, and the screen basis that follows from it. Face-on, a cube
 * projects to a square and reads as a flat poster of atoms; off-axis it reads as a volume.
 */
const EYE = Vec3.normalize(Vec3(), Vec3.create(Math.sin(0.33) * Math.cos(0.20), Math.sin(0.20),
                                               Math.cos(0.33) * Math.cos(0.20)));
const WORLD_UP = Vec3.create(0, 1, 0);
const SCREEN_X = Vec3.normalize(Vec3(), Vec3.cross(Vec3(), WORLD_UP, EYE));
const SCREEN_Y = Vec3.cross(Vec3(), EYE, SCREEN_X);

/** Clearance in CSS px between the cell's atoms and the edge of the stage. */
const CELL_MARGIN_PX = 8;
/** Fraction of the stage the close-up's subject occupies, along whichever axis binds first. */
export const SUBJECT_FILL = 0.62;

/** The same fraction for the whole cell, from its clearance on the shorter side of the stage. */
export const cellFill = (width: number, height: number) =>
  1 - (2 * CELL_MARGIN_PX) / Math.min(width, height);

/**
 * The close-up's cutoff, as a multiple of the distance from the frame centre to its corner.
 * Molecules within it of the ion are drawn, whole. Above 1 so the liquid runs off the frame
 * rather than ending inside it.
 */
export const CONTEXT_CUTOFF = 1.25;

/**
 * Each atom in the camera's own frame: screen x, screen y, depth toward the camera, radius.
 * Radius is carried along because a sphere's silhouette, not its centre, is what has to fit.
 */
export function cameraFrame(
  positions: ArrayLike<number>,
  center: readonly number[],
  radiusOf: (index: number) => number,
  indices: readonly number[],
) {
  const packed = new Float32Array(indices.length * 4);
  indices.forEach((i, slot) => {
    const dx = positions[i * 3] - center[0];
    const dy = positions[i * 3 + 1] - center[1];
    const dz = positions[i * 3 + 2] - center[2];
    packed[slot * 4] = dx * SCREEN_X[0] + dy * SCREEN_X[1] + dz * SCREEN_X[2];
    packed[slot * 4 + 1] = dx * SCREEN_Y[0] + dy * SCREEN_Y[1] + dz * SCREEN_Y[2];
    packed[slot * 4 + 2] = dx * EYE[0] + dy * EYE[1] + dz * EYE[2];
    packed[slot * 4 + 3] = radiusOf(i);
  });
  return packed;
}

/**
 * The same packing as a bound on every atom over the whole loop.
 *
 * A camera solved on one configuration frames the cell at that instant and lets it run off the
 * canvas later in the loop: on the phone viewport the silhouette's own edge moves 45 px over the
 * 30 ps the asset covers. Each atom contributes two entries carrying the extremes it reaches
 * anywhere in the loop, one for each side, both at the nearest depth it ever reaches. That
 * encloses the true silhouette at every phase and keeps the signs the aim solve needs.
 */
export function packCellBounds(
  frames: Float32Array[], center: readonly number[], radiusOf: (index: number) => number,
) {
  const atomCount = frames[0].length / 3;
  const packed = new Float32Array(atomCount * 8);
  for (let i = 0; i < atomCount; i++) {
    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity, zMax = -Infinity;
    for (const frame of frames) {
      const dx = frame[i * 3] - center[0];
      const dy = frame[i * 3 + 1] - center[1];
      const dz = frame[i * 3 + 2] - center[2];
      const x = dx * SCREEN_X[0] + dy * SCREEN_X[1] + dz * SCREEN_X[2];
      const y = dx * SCREEN_Y[0] + dy * SCREEN_Y[1] + dz * SCREEN_Y[2];
      const z = dx * EYE[0] + dy * EYE[1] + dz * EYE[2];
      if (x < xMin) xMin = x;
      if (x > xMax) xMax = x;
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
      if (z > zMax) zMax = z;
    }
    const radius = radiusOf(i);
    packed.set([xMax, yMax, zMax, radius, xMin, yMin, zMax, radius], i * 8);
  }
  return packed;
}

/**
 * Where to put the camera so that `aimed` sits in the middle of the viewport and `packed` fits
 * within `fill` of it, touching that bound on one side. The close-up aims at the same atoms it
 * fits. The cell aims at the eight corners of its box: whole molecules hang over the box by
 * different amounts on each side, and centring on them leaves the box itself off centre.
 *
 * Solved under perspective, for the aim as well as the distance. A parallel-projection distance
 * clips, because an atom on the near side projects further out than its offset says, and for the
 * same reason aiming at the centroid leaves unequal margins. Screen offset over depth falls
 * monotonically with distance, so the pair settles by bisecting and re-aiming, a few passes each.
 */
export function solveCamera(
  packed: Float32Array, aimed: Float32Array, fill: number, halfFov: number, aspect: number,
) {
  const tan = Math.tan(halfFov);
  let nearest = -Infinity;
  let reach = 0;
  for (let i = 0; i < packed.length; i += 4) {
    nearest = Math.max(nearest, packed[i + 2] + packed[i + 3]);
    reach = Math.max(reach, Math.hypot(packed[i], packed[i + 1]) + packed[i + 3]);
  }

  const extremes = (points: Float32Array, distance: number, offsetX: number, offsetY: number) => {
    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    for (let i = 0; i < points.length; i += 4) {
      const halfHeight = (distance - points[i + 2]) * tan;
      const halfWidth = halfHeight * aspect;
      const x = (points[i] - offsetX) / halfWidth;
      const y = (points[i + 1] - offsetY) / halfHeight;
      const rx = points[i + 3] / halfWidth;
      const ry = points[i + 3] / halfHeight;
      if (x + rx > xMax) xMax = x + rx;
      if (x - rx < xMin) xMin = x - rx;
      if (y + ry > yMax) yMax = y + ry;
      if (y - ry < yMin) yMin = y - ry;
    }
    return { xMin, xMax, yMin, yMax };
  };

  let offsetX = 0;
  let offsetY = 0;
  let distance = nearest + reach * 4 + 10;
  for (let pass = 0; pass < 6; pass++) {
    let low = nearest + 0.05;
    let high = low + 4 * reach + 10;
    for (let step = 0; step < 40; step++) {
      const mid = (low + high) / 2;
      const e = extremes(packed, mid, offsetX, offsetY);
      if (Math.max(e.xMax, -e.xMin, e.yMax, -e.yMin) > fill) low = mid; else high = mid;
    }
    distance = high;
    const e = extremes(aimed, distance, offsetX, offsetY);
    offsetX += ((e.xMax + e.xMin) / 2) * distance * tan * aspect;
    offsetY += ((e.yMax + e.yMin) / 2) * distance * tan;
  }
  return { distance, reach, offsetX, offsetY, halfHeightNm: distance * tan };
}

/**
 * Radius that draws an edge of the box as a `strong` line on a stage `heightPx` tall.
 *
 * One radius for all twelve, so the box stays a rigid object when the reader turns it. It is taken
 * at the middle of the face nearest the camera, whose edges are the ones no atom covers: they come
 * out between 1.7 and 2.4 px, and the far edges between 1.2 and 1.4.
 */
export function cellEdgeRadius(
  solved: ReturnType<typeof solveCamera>, halfDepthNm: number, halfFov: number, heightPx: number,
) {
  const nmPerPx = (2 * (solved.distance - halfDepthNm * EYE[2]) * Math.tan(halfFov)) / heightPx;
  return (LINE.strong / 2) * nmPerPx;
}

/** The solved placement as a Mol* snapshot, over whatever else the current camera carries. */
export function makeCameraSnapshot<T extends CameraSnapshotLike>(
  camera: T, center: readonly [number, number, number], solved: ReturnType<typeof solveCamera>,
) {
  const target = Vec3.create(...center);
  Vec3.scaleAndAdd(target, target, SCREEN_X, solved.offsetX);
  Vec3.scaleAndAdd(target, target, SCREEN_Y, solved.offsetY);
  return {
    ...camera,
    target,
    position: Vec3.scaleAndAdd(Vec3(), target, EYE, solved.distance),
    up: WORLD_UP,
    radius: solved.reach,
    radiusMax: solved.reach * 4,
    minNear: solved.reach * 0.05,
  };
}
