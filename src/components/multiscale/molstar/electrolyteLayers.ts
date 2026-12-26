import { Color } from "molstar/lib/mol-util/color/color.js";
import { COORDINATION_COLORS, type ElectrolyteTopology } from "../allatom/electrolyteData";
import { ATOM_MATERIAL, CYAN, PURPLE, SLATE } from "./appearance";
import { ELEMENT_COLOR, ION_RADIUS_NM, type Prepared } from "./prepareElectrolyte";
import type { ColorValue, ResearchLayer, ResearchPrimitive } from "./sceneTypes";

/** Dark-mode `--muted-foreground`. A mid grey, so the box keeps 3:1 against both canvas colours. */
const CELL_COLOR = Color.fromHexStyle("#878580");
const COUNT_COLOR = COORDINATION_COLORS.map((hex) => Color.fromHexStyle(hex));

/** Gather the given atoms' positions into a contiguous buffer for one impostor layer. */
function gather(frame: Float32Array, indices: ArrayLike<number>) {
  const out = new Float32Array(indices.length * 3);
  for (let slot = 0; slot < indices.length; slot++) {
    const i = indices[slot] * 3;
    out[slot * 3] = frame[i];
    out[slot * 3 + 1] = frame[i + 1];
    out[slot * 3 + 2] = frame[i + 2];
  }
  return out;
}

/**
 * Bonds, trimmed to the surfaces of the two atoms they join rather than run centre to centre.
 *
 * The buried length is invisible while the atoms are opaque. Once they are translucent it is
 * blended rather than occluded, and reads as a rod skewering every atom.
 */
function bondLayer(
  label: string, frame: Float32Array, pairs: ArrayLike<number>,
  atomRadius: (index: number) => number,
  radius: number, color: ColorValue, alpha: number,
): ResearchLayer {
  const count = pairs.length / 2;
  const starts = new Float32Array(count * 3);
  const ends = new Float32Array(count * 3);
  let kept = 0;
  for (let bond = 0; bond < count; bond++) {
    const ai = pairs[bond * 2];
    const bi = pairs[bond * 2 + 1];
    const ax = frame[ai * 3], ay = frame[ai * 3 + 1], az = frame[ai * 3 + 2];
    const bx = frame[bi * 3], by = frame[bi * 3 + 1], bz = frame[bi * 3 + 2];
    const length = Math.hypot(bx - ax, by - ay, bz - az);
    const from = atomRadius(ai);
    const to = atomRadius(bi);
    // Nothing sticks out between two atoms that already touch, so there is nothing to draw.
    if (length <= from + to) continue;
    const ux = (bx - ax) / length, uy = (by - ay) / length, uz = (bz - az) / length;
    starts[kept * 3] = ax + ux * from;
    starts[kept * 3 + 1] = ay + uy * from;
    starts[kept * 3 + 2] = az + uz * from;
    ends[kept * 3] = bx - ux * to;
    ends[kept * 3 + 1] = by - uy * to;
    ends[kept * 3 + 2] = bz - uz * to;
    kept++;
  }
  return { label, starts: starts.subarray(0, kept * 3), ends: ends.subarray(0, kept * 3),
           radius, color, params: { alpha, quality: "high", material: ATOM_MATERIAL } };
}

/**
 * The twelve edges of the box, with a ball of the same radius on every corner. Three flat-ended
 * cylinders meeting at right angles leave a notch on the outside of the corner, and the ball fills
 * it without standing out from any of them.
 */
function cellFrame(corners: [number, number, number][], radius: number): ResearchPrimitive[] {
  const balls: ResearchPrimitive[] = corners.map((center) => ({
    kind: "sphere", center, radius, color: CELL_COLOR,
  }));
  const edges = corners.flatMap((start, v): ResearchPrimitive[] => [1, 2, 4]
    .filter((step) => !(v & step))
    .map((step) => ({ kind: "cylinder", start, end: corners[v | step], radiusTop: radius,
                      radiusBottom: radius, radialSegments: 16, color: CELL_COLOR })));
  return [...edges, ...balls];
}

/**
 * The whole periodic cell: every atom, every bond, and the 68 lithiums over the top lit by the
 * count each is holding. Nothing is thinned out, because the size of the box is the claim.
 */
export function wideLayers(
  topology: ElectrolyteTopology, prepared: Prepared, frame: Float32Array, frameIndex: number,
  edgeRadiusNm: number,
): ResearchLayer[] {
  const buckets = prepared.smoothedBucket[frameIndex] ?? [];
  const byBucket: number[][] = [[], [], []];
  topology.lithium.forEach((index, ion) => byBucket[buckets[ion] ?? 1].push(index));

  return [
    { label: "Simulation Cell", primitives: cellFrame(prepared.cellCorners, edgeRadiusNm),
      // Mol* outlines opaque objects only, and its black outline adds a pixel to each side of a
      // line this thin. Just short of opaque and unlit, the edge is drawn at its own width.
      params: { alpha: 0.99, ignoreLight: true } },
    bondLayer("Electrolyte Bonds", frame, prepared.cellBonds, prepared.bulkRadius,
              prepared.bulkStickRadius, SLATE, 1),
    ...prepared.bulkGroups.map((group) => ({
      label: `Electrolyte ${group.element}`,
      centers: gather(frame, group.indices),
      radius: group.radius,
      color: group.color,
      params: { alpha: 1, quality: "high", material: ATOM_MATERIAL },
    })),
    ...byBucket.map((indices, bucket) => ({
      label: `Lithium ${bucket}`,
      centers: gather(frame, indices),
      radius: ION_RADIUS_NM,
      color: COUNT_COLOR[bucket],
      params: { alpha: 1, quality: "high", material: ATOM_MATERIAL, emissive: 0.1 },
    })),
  ];
}

/**
 * One ion, the molecules it is holding, and the liquid within a cutoff of it.
 *
 * The cutoff is applied to whole molecules, by the distance from the ion to each molecule's
 * centre, re-evaluated every frame, so no carbonate is drawn by halves.
 */
export function closeLayers(
  topology: ElectrolyteTopology, prepared: Prepared, frame: Float32Array, cutoffNm: number,
): ResearchLayer[] {
  const focusIndex = topology.focusLithium * 3;
  const focus = [frame[focusIndex], frame[focusIndex + 1], frame[focusIndex + 2]];
  const byElement = new Map<string, number[]>();
  const contextBonds: number[] = [];
  for (const { residue, atoms } of prepared.molecules) {
    if (prepared.subjectResidues.has(residue)) continue;
    let cx = 0, cy = 0, cz = 0;
    for (const atom of atoms) {
      cx += frame[atom * 3]; cy += frame[atom * 3 + 1]; cz += frame[atom * 3 + 2];
    }
    const n = atoms.length;
    if (Math.hypot(cx / n - focus[0], cy / n - focus[1], cz / n - focus[2]) > cutoffNm) continue;
    for (const atom of atoms) {
      const element = topology.elements[atom];
      const list = byElement.get(element);
      if (list) list.push(atom); else byElement.set(element, [atom]);
    }
    for (const [a, b] of prepared.moleculeBonds.get(residue) ?? []) contextBonds.push(a, b);
  }

  const at = (index: number): [number, number, number] =>
    [frame[index * 3], frame[index * 3 + 1], frame[index * 3 + 2]];
  const subjectSpheres: ResearchPrimitive[] = [{
    kind: "sphere", center: at(topology.focusLithium), radius: prepared.focusRadius, color: PURPLE,
  }];
  const marked: ResearchPrimitive[] = [...prepared.coordinating].map((oxygen) => ({
    kind: "sphere", center: at(oxygen), radius: prepared.markRadius, color: CYAN,
  }));
  for (const i of prepared.shell) {
    if (prepared.coordinating.has(i)) continue;
    subjectSpheres.push({ kind: "sphere", center: at(i), radius: prepared.ball(i),
                          color: ELEMENT_COLOR[topology.elements[i]] ?? SLATE });
  }
  const subjectSticks: ResearchPrimitive[] = [];
  for (const residue of prepared.subjectResidues) {
    for (const [a, b] of prepared.moleculeBonds.get(residue) ?? []) {
      subjectSticks.push({ kind: "cylinder", start: at(a), end: at(b),
                           radiusTop: prepared.stickRadius, radiusBottom: prepared.stickRadius,
                           radialSegments: 10, color: SLATE });
    }
  }

  // The liquid around the subject is context. Held at an alpha where it reads as the medium the
  // ion sits in without competing with the complex drawn opaque inside it.
  const contextAlpha = 0.16;
  return [
    bondLayer("Liquid Bonds", frame, contextBonds, prepared.ball,
              prepared.stickRadius, SLATE, contextAlpha),
    ...[...byElement.entries()].map(([element, indices]) => ({
      label: `Liquid ${element}`,
      centers: gather(frame, indices),
      // Ball scale, the same one the subject uses. At the bulk's 0.42 the spheres of a bond
      // already overlap, so trimming the bond to their surfaces leaves nothing between them
      // and the liquid reads as loose dots rather than molecules.
      radius: prepared.ball(indices[0]),
      color: ELEMENT_COLOR[element] ?? SLATE,
      params: { alpha: contextAlpha, quality: "high", material: ATOM_MATERIAL },
    })),
    { label: "Solvation Shell", primitives: subjectSpheres,
      params: { alpha: 1, quality: "high", material: ATOM_MATERIAL, emissive: 0.08 } },
    { label: "Shell Bonds", primitives: subjectSticks,
      params: { alpha: 0.95, quality: "high", material: ATOM_MATERIAL } },
    { label: "Coordinating Oxygens", primitives: marked,
      params: { alpha: 1, quality: "high", material: ATOM_MATERIAL, emissive: 0.45 } },
  ];
}
