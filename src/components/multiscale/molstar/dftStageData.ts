import type { ValueScale } from "./sceneTypes";
import { centerPoints } from "./geometry";

/** One mesh's slices of the accompanying .bin, in the layout scripts/generate-dft-data.py writes. */
export interface MeshSlice {
  vertexCount: number;
  faceCount: number;
  vertices: number;
  faces: number;
  normals?: number;
  values?: number;
}

export interface IsosurfaceMesh {
  vertices: Float32Array;
  faces: Uint32Array;
  /** Exact surface normal from the interpolated field gradient. */
  normals?: Float32Array;
  /** Per-vertex departure from the converged surface; see scripts/generate-dft-data.py. */
  values?: Float32Array;
}

export interface DftScaffoldData {
  atoms: number[][];
  elements: string[];
  bonds: number[][];
  bondOrders: number[];
}

export interface FrontierOrbitalData {
  homoIsosurface: { positive: IsosurfaceMesh; negative: IsosurfaceMesh };
  lumoIsosurface: { positive: IsosurfaceMesh; negative: IsosurfaceMesh };
  orbitalEnergies: { homoEV: number; lumoEV: number };
}

export interface DensitySnapshot {
  colorT: number;
  /** "Iter N", ORCA's own iteration number, written by scripts/generate-dft-data.py. */
  label: string;
  /** How this frame's departures map onto the ramp; see `frameScales`. */
  valueScale: ValueScale;
  mesh: IsosurfaceMesh;
}

export interface DensityEvolutionData {
  finalDensity: { mesh: IsosurfaceMesh };
  snapshots: DensitySnapshot[];
}

export interface DftStageData {
  molecule: DftScaffoldData;
  densityEvolution: DensityEvolutionData;
  frontier: FrontierOrbitalData | null;
  center: [number, number, number];
}

/**
 * Meshes arrive as one binary blob with byte offsets in the JSON beside it, so the arrays here are
 * views of the downloaded buffer and nothing is parsed.
 */
function sliceMesh(buffer: ArrayBuffer, slice: MeshSlice): IsosurfaceMesh {
  return {
    vertices: new Float32Array(buffer, slice.vertices, slice.vertexCount * 3),
    faces: new Uint32Array(buffer, slice.faces, slice.faceCount * 3),
    normals: slice.normals === undefined
      ? undefined
      : new Float32Array(buffer, slice.normals, slice.vertexCount * 3),
    values: slice.values === undefined
      ? undefined
      : new Float32Array(buffer, slice.values, slice.vertexCount),
  };
}

/** Move a mesh onto the molecule's centre, in place, so it runs once per slice of the buffer. */
function shiftMesh(mesh: IsosurfaceMesh, centre: number[]): IsosurfaceMesh {
  for (let at = 0; at < mesh.vertices.length; at += 3) {
    mesh.vertices[at] -= centre[0];
    mesh.vertices[at + 1] -= centre[1];
    mesh.vertices[at + 2] -= centre[2];
  }
  return mesh;
}

/** |values| at `q`, from a copy so the mesh's own buffer keeps its vertex order. */
function percentileAbs(values: ArrayLike<number> | undefined, q: number) {
  if (!values || values.length === 0) return 0;
  const sorted = Float32Array.from(values, Math.abs).sort();
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
}

// The colour transfer's tuning, measured against the run's own vertex distributions.
//
// Within a frame: knee = p95/SHAPE_SPREAD, saturating at p99. The departure spans 3 down to
// 8e-5 across the run, and any transfer fixed for the whole run leaves the early frames as two
// ramp-end colours with a thin seam between - at a knee low enough for the late frames, |v|=0.1
// is already t = 0.75. Keyed to each frame's own p95 instead, frames 2-8 go from 2-3 occupied
// colour bands to 6-10 with the mass in the interior.
//
// Across frames: only `amp` moves, on one run-wide signed-log envelope (`envelopeKnee` with a
// coarse second term at 0.3 for the top decades), so a frame's loudness still says how far
// from convergence it is: 1.0 at iteration 2, 0.69 at 12, 0.32 at 30, 0.19 at 41, 0.11-0.14 from
// 43 on, where the energy change is below 1e-5 Eh but meets the run's TolE (1e-8 Eh) only at 59.
// It has no floor, because one would hold the late frames at the loudness of a much earlier one
// and drop to flat at 59. Frames 2-3 keep a pile at the low end and 59 is exactly zero; both are
// the data (40% of early vertices really sit in 0.15 decade of "far below", and 59 is the
// reference itself).
const SHAPE_SPREAD = 20;
/** Decades below the run's largest departure where the envelope's fine knee sits. */
const ENVELOPE_DECADES = 5;
const ENVELOPE_COARSE_KNEE = 0.3;
const ENVELOPE_COARSE_WEIGHT = 2;
/** Departures are clipped here by scripts/isosurface_remesh.py; the envelope tops out at it. */
const DEPARTURE_CLIP = 3;

function frameScales(snapshots: { mesh: IsosurfaceMesh }[]): ValueScale[] {
  const pooled = percentileAbs(
    Float32Array.from(snapshots.flatMap((entry) => Array.from(entry.mesh.values ?? []))), 0.98);
  const envelopeKnee = Math.max(pooled, 1e-6) * 10 ** -ENVELOPE_DECADES;
  const envelope = (v: number) =>
    Math.asinh(v / envelopeKnee) + ENVELOPE_COARSE_WEIGHT * Math.asinh(v / ENVELOPE_COARSE_KNEE);
  return snapshots.map((entry) => {
    const p95 = percentileAbs(entry.mesh.values, 0.95);
    const p99 = percentileAbs(entry.mesh.values, 0.99);
    if (p95 <= 0) return { knee: 0, norm: 1, amp: 0 };
    const knee = p95 / SHAPE_SPREAD;
    return {
      knee,
      norm: Math.asinh(p99 / knee),
      amp: Math.min(1, envelope(p95) / envelope(DEPARTURE_CLIP)),
    };
  });
}

function withScales(snapshots: Omit<DensitySnapshot, "valueScale">[]): DensitySnapshot[] {
  const scales = frameScales(snapshots);
  return snapshots.map((entry, index) => ({ ...entry, valueScale: scales[index] }));
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function centerFrontierData(raw: any, buffer: ArrayBuffer, center: number[]): FrontierOrbitalData {
  const at = (slice: MeshSlice) => shiftMesh(sliceMesh(buffer, slice), center);
  return {
    homoIsosurface: { positive: at(raw.homoIsosurface.positive),
                      negative: at(raw.homoIsosurface.negative) },
    lumoIsosurface: { positive: at(raw.lumoIsosurface.positive),
                      negative: at(raw.lumoIsosurface.negative) },
    orbitalEnergies: raw.orbitalEnergies ?? {},
  };
}

export function centerDftData(
  molecule: DftScaffoldData,
  evolution: any,
  buffer: ArrayBuffer,
): DftStageData {
  const centered = centerPoints(molecule.atoms);
  const at = (slice: MeshSlice) => shiftMesh(sliceMesh(buffer, slice), centered.center);

  return {
    molecule: {
      atoms: centered.points,
      elements: molecule.elements,
      bonds: molecule.bonds,
      bondOrders: molecule.bondOrders,
    },
    densityEvolution: {
      finalDensity: { mesh: at(evolution.finalDensity.mesh) },
      // Each frame has its own mesh, with its own vertex count and its own bytes to shift.
      snapshots: withScales((evolution.snapshots as any[]).map((snapshot: any) => ({
        colorT: snapshot.colorT,
        label: snapshot.label,
        mesh: at(snapshot.mesh),
      }))),
    },
    frontier: null,
    center: centered.center as [number, number, number],
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
