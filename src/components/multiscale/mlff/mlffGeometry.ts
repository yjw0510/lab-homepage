import { VDW_NM } from "../ballAndStick";
import type {
  ForcedAtom,
  MlffSceneData,
  MlffSystemData,
  Neighborhood,
  PlacedAtom,
  Vec3,
  ViewMatrix,
} from "./mlffTypes";

/** Drawn ball radius over van der Waals radius, the ratio the WebP renders were made with. */
const BALL_SCALE = 0.22;
const ANGSTROM_PER_NM = 10;
/** Every force arrow has this length in space beyond its ball, in Å. The figure shows direction
 *  only, so an arrow looks shorter on screen when it tilts, never because the force is weak. */
const FORCE_ARROW_LENGTH = 0.75;
/** The carbon whose surroundings the first scene follows, in the atom order of molecule.json. */
export const CENTER_CARBON = 4;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const rotate = (view: ViewMatrix, v: Vec3): Vec3 => [dot(view[0], v), dot(view[1], v), dot(view[2], v)];

function place(index: number, element: string, position: Vec3, origin: Vec3, view: ViewMatrix): PlacedAtom {
  const offset = subtract(position, origin);
  const [x, y, z] = rotate(view, offset);
  return {
    index,
    element,
    radius: BALL_SCALE * ANGSTROM_PER_NM * VDW_NM[element],
    distance: Math.hypot(...offset),
    x,
    y,
    z,
  };
}

export function buildArrangements({ frames, elements, moleculeView }: MlffSceneData): PlacedAtom[][] {
  return frames.map(({ atoms }) =>
    atoms.map((position, index) => place(index, elements[index], position, atoms[CENTER_CARBON], moleculeView)));
}

export function buildNeighborhood(system: MlffSystemData, view: ViewMatrix): Neighborhood {
  const origin = system.atoms[system.focusIndex];
  const placed = system.atoms.map((position, index) => place(index, system.elements[index], position, origin, view));
  const withForce = (atom: PlacedAtom): ForcedAtom => {
    const [fx, fy, fz] = rotate(view, system.forces[atom.index]);
    const onScreen = Math.hypot(fx, fy);
    const tilt = onScreen / Math.hypot(fx, fy, fz);
    return {
      ...atom,
      force: {
        dx: fx / onScreen,
        dy: fy / onScreen,
        length: (atom.radius + FORCE_ARROW_LENGTH) * tilt - atom.radius,
      },
    };
  };

  const [center, ...neighbors] = placed
    .filter(({ distance }) => distance <= system.cutoff)
    .sort((a, b) => a.distance - b.distance)
    .map(withForce);
  const insideResidues = new Set(neighbors.map(({ index }) => system.residueIds[index]));
  const outside = placed.filter(({ index, distance }) =>
    distance > system.cutoff && insideResidues.has(system.residueIds[index]));

  return {
    cutoff: system.cutoff,
    center,
    neighbors,
    outside,
    cosines: neighbors.map((a) =>
      neighbors.map((b) => (a.x * b.x + a.y * b.y + a.z * b.z) / (a.distance * b.distance))),
  };
}

/** The neighbour whose direction is closest to a right angle with `selected`, among the oxygens. */
export function mostPerpendicularOxygen({ neighbors, cosines }: Neighborhood, selected: number): number {
  let best = -1;
  neighbors.forEach(({ element }, index) => {
    if (element !== "O" || index === selected) return;
    if (best < 0 || Math.abs(cosines[selected][index]) < Math.abs(cosines[selected][best])) best = index;
  });
  return best;
}

export function angleDegrees(cosine: number): number {
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI;
}

/** The arc between two neighbour directions, drawn in the plane they span and then projected.
 *  Its radius is half the shorter of the two distances. */
export function angleArc(a: PlacedAtom, b: PlacedAtom, cosine: number): Array<[number, number]> {
  const angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
  const radius = 0.5 * Math.min(a.distance, b.distance);
  const steps = 60;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const fromA = Math.sin((1 - i / steps) * angle) / Math.sin(angle) / a.distance;
    const fromB = Math.sin((i / steps) * angle) / Math.sin(angle) / b.distance;
    return [radius * (a.x * fromA + b.x * fromB), radius * (a.y * fromA + b.y * fromB)];
  });
}

/** Screen angle of the cutoff radius that keeps furthest from every ball. `maxRise` bounds how far
 *  it may leave the centre vertically, in Å. */
export function clearestRadius({ cutoff, center, neighbors, outside }: Neighborhood, maxRise: number): number {
  const others = [...neighbors, ...outside];
  let best = -Infinity;
  let angle = 0;
  for (let degree = 0; degree < 360; degree += 1) {
    const candidate = (degree * Math.PI) / 180;
    const dx = Math.cos(candidate);
    const dy = Math.sin(candidate);
    const clearance = Math.min(...others.map((atom) => {
      const along = Math.min(cutoff, Math.max(center.radius, atom.x * dx + atom.y * dy));
      return Math.hypot(along * dx - atom.x, along * dy - atom.y) - atom.radius;
    }));
    const slack = Math.min(clearance, maxRise - cutoff * Math.abs(dy));
    if (slack > best) {
      best = slack;
      angle = candidate;
    }
  }
  return angle;
}

/** What the balls cover along one axis, in Å. */
export function extent(atoms: PlacedAtom[], axis: "x" | "y") {
  const low = Math.min(...atoms.map((atom) => atom[axis] - atom.radius));
  const high = Math.max(...atoms.map((atom) => atom[axis] + atom.radius));
  return { size: high - low, middle: (low + high) / 2 };
}
