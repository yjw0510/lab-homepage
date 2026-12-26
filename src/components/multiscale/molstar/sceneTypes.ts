import type { PluginUIContext } from "molstar/lib/mol-plugin-ui/context.js";
import type { Vec3 } from "molstar/lib/mol-math/linear-algebra.js";
import type { Color } from "molstar/lib/mol-util/color/color.js";

export interface ResearchCameraActions {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  reset: () => void;
  getMetrics?: () => Record<string, unknown> | null;
}

export type PluginLike = PluginUIContext;
export type ColorValue = Color;
export interface CameraSnapshotLike {
  target: Vec3;
  position: Vec3;
  radius: number;
  // Mol* bails out of Camera.update() while this is 0, and sets it itself only on a camera
  // reset. A stage that places the camera on its own has to write it alongside the placement.
  radiusMax?: number;
  /**
   * Floor on the distance from the camera to the near clip plane, in scene units.
   *
   * Mol* starts the canvas at 1, which suits structures measured in Angstroms. The electrolyte
   * scene is in nanometres and framed at a radius under one, so with that floor a few zoom steps
   * push the near plane into the scene and it cuts the molecules facing the camera. Scenes that
   * are not in Angstroms have to set their own.
   */
  minNear?: number;
}

export interface SpherePrimitive {
  kind: "sphere";
  center: [number, number, number];
  radius: number;
  color: ColorValue;
  label?: string;
}

export interface CylinderPrimitive {
  kind: "cylinder";
  start: [number, number, number];
  end: [number, number, number];
  radiusTop: number;
  radiusBottom: number;
  radialSegments?: number;
  color: ColorValue;
  label?: string;
}

export interface DashedCylinderPrimitive {
  kind: "dashed-cylinder";
  start: [number, number, number];
  end: [number, number, number];
  radius: number;
  dashCount: number;
  color: ColorValue;
  label?: string;
}

export interface TrianglePrimitive {
  kind: "triangle";
  a: [number, number, number];
  b: [number, number, number];
  c: [number, number, number];
  color: ColorValue;
  doubleSided?: boolean;
  label?: string;
}

/**
 * How one primitive's `values` land on DENSITY_RAMP: `t = amp * asinh(value / knee) / norm`,
 * with the quotient clamped to -1..1 and `t` = 0 at the middle of the ramp.
 *
 * Shape and envelope are separate on purpose. `knee`/`norm` are fitted to this frame's own value
 * distribution, so the surface grades smoothly instead of piling onto the ramp ends; `amp` is set
 * on a scale shared by the whole run, so across frames only the envelope moves and convergence
 * stays legible. The producer decides both - see `frameScales` in MolstarDftStage, which carries
 * the measurements behind them.
 */
export interface ValueScale {
  /** Signed-log knee for this frame's values. Non-positive puts every value at the middle of the ramp. */
  knee: number;
  /** asinh units from the knee to where the shape saturates (this frame's p99). */
  norm: number;
  /** Fraction of the half-ramp this frame may use, 0..1, from the run-wide envelope. */
  amp: number;
}

export interface MeshPrimitive {
  kind: "mesh";
  /** Flat xyz triples. Typed arrays because these come straight out of a .bin. */
  vertices: Float32Array;
  /** Flat vertex-index triples. */
  faces: Uint32Array;
  color: ColorValue;
  doubleSided?: boolean;
  label?: string;
  /**
   * One scalar per vertex, coloured through DENSITY_RAMP. `color` then paints nothing.
   *
   * The SCF scene uses it for how far this iteration's density is from the converged one. The
   * surface itself stays the total density, which is what the page says it is; the colour is
   * what settles with the field. The surface alone moves too little to show that: at the first
   * iteration its median vertex is 0.6 A from the converged surface, in a scene 13 A in radius.
   */
  values?: Float32Array;
  /** How `values` map onto the ramp for this primitive; see `valueColor` and `ValueScale`. */
  valueScale?: ValueScale;
  /**
   * Exact surface normal per vertex, flat xyz triples.
   *
   * Two things depend on it. Supplied normals are written straight through, so Mol* does not
   * have to average the incident triangles for a normal we already know exactly. And with
   * normals a triangle defines a curved patch, which `subdivide` then tessellates.
   */
  normals?: Float32Array;
  /**
   * Split each triangle into this many per edge along its PN patch. 1 leaves it flat.
   *
   * Requires `normals`. Costs the square in triangles and nothing in payload, which is the
   * point: the file stays a coarse mesh and the curve is reconstructed here.
   */
  subdivide?: number;
}

export type ResearchPrimitive =
  | SpherePrimitive
  | CylinderPrimitive
  | DashedCylinderPrimitive
  | TrianglePrimitive
  | MeshPrimitive;

export interface ResearchLayerSpec {
  label: string;
  primitives: ResearchPrimitive[];
  params?: Partial<Record<string, unknown>>;
}

/**
 * A layer drawn as impostor spheres instead of meshes.
 *
 * The mesh path tessellates every sphere into 320 triangles on the CPU, which is fine for the
 * few hundred a schematic draws and impossible for the ten thousand a periodic cell holds:
 * 3.2 M triangles rebuilt per frame is seconds, not milliseconds. Impostors upload three
 * floats per atom and let the fragment shader do the sphere, so a full simulation box can be
 * re-sent every frame. Use this for atom counts in the thousands, the mesh path for
 * everything shaped like a diagram.
 *
 * One colour and one radius for the whole layer, so callers split by element rather than pass
 * per-atom arrays. Mol* fills its colour and size arrays by calling back once per sphere, and at
 * twenty thousand spheres a frame looking the values up was 45% of the frame time. Returning a
 * constant took the whole-cell view from 13.3 to 23.5 frames a second with nothing else changed.
 */
export interface ResearchSpheresLayerSpec {
  label: string;
  centers: Float32Array;
  radius: number;
  color: ColorValue;
  params?: Partial<Record<string, unknown>>;
}

/**
 * Bonds drawn as impostor cylinders, for the same reason the spheres above are impostors: the
 * periodic cell holds 9,482 of them, which as meshed tubes is 1.1 M triangles rebuilt per frame.
 * One start, one end and a radius per bond instead, and the fragment shader does the tube.
 */
export interface ResearchCylindersLayerSpec {
  label: string;
  starts: Float32Array;
  ends: Float32Array;
  radius: number;
  color: ColorValue;
  params?: Partial<Record<string, unknown>>;
}

export type ResearchLayer =
  | ResearchLayerSpec
  | ResearchSpheresLayerSpec
  | ResearchCylindersLayerSpec;
