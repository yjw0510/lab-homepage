export type Vec3 = [number, number, number];
/** Rows are the unit vectors that point right, down and towards the reader. */
export type ViewMatrix = [Vec3, Vec3, Vec3];

/** public/data/multiscale/mlff/system.json, in Å. */
export interface MlffSystemData {
  focusIndex: number;
  cutoff: number;
  atoms: Vec3[];
  elements: string[];
  residueIds: number[];
  forces: Vec3[];
}

/** public/figures/mlff-scenes/scenes.json: the views the WebP renders were made with, and the
 *  five caffeine geometries taken from allatom/trajectory.json. */
export interface MlffSceneData {
  moleculeView: ViewMatrix;
  waterView: ViewMatrix;
  elements: string[];
  frames: Array<{ frame: number; timePs: number; atoms: Vec3[] }>;
}

export interface MlffVisualData {
  system: MlffSystemData;
  scenes: MlffSceneData;
}

/** An atom in Å relative to the centre atom, after projection: x right, y down, z to the reader. */
export interface PlacedAtom {
  index: number;
  element: string;
  radius: number;
  distance: number;
  x: number;
  y: number;
  z: number;
}

/** `force` is the on-screen direction of the force and how much of the arrow shows past the ball. */
export interface ForcedAtom extends PlacedAtom {
  force: { dx: number; dy: number; length: number };
}

export interface Neighborhood {
  cutoff: number;
  center: ForcedAtom;
  /** Atoms inside the cutoff, nearest first. */
  neighbors: ForcedAtom[];
  /** Atoms beyond the cutoff that complete a water molecule with an atom inside it. */
  outside: PlacedAtom[];
  /** cos θ between the directions of neighbours j and k, in the order of `neighbors`. */
  cosines: number[][];
}
