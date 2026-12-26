import { Color } from "molstar/lib/mol-util/color/color.js";
import type { ElectrolyteTopology } from "../allatom/electrolyteData";
import { BALL_CLEARANCE, STICK_TO_BALL, VDW_NM } from "../ballAndStick";
import { CARBON, HYDROGEN, OXYGEN, PURPLE, SLATE } from "./appearance";
import { cameraFrame, packCellBounds } from "./electrolyteCamera";
import { buildSmoothedBuckets } from "./electrolyteTrajectory";
import type { ColorValue } from "./sceneTypes";

const SHELL_CUTOFF_NM = 0.28;

export const ELEMENT_COLOR: Record<string, ColorValue> = {
  C: CARBON,
  H: HYDROGEN,
  O: OXYGEN,
  F: Color.fromHexStyle("#7dd3fc"),
  P: Color.fromHexStyle("#f97316"),
  Li: PURPLE,
};

/**
 * The bulk is a medium, so its spheres overlap, which is what a liquid looks like. The solvation
 * complex is a diagram and its spheres must not: BALL_CLEARANCE caps a ball's diameter at a
 * fraction of the shortest bond it has to sit on.
 */
const BULK_SCALE = 0.42;
const MARK_TO_BALL = 1.3;
/**
 * The lithiums are drawn over the bulk at this radius, three times a solvent ball, so the camera
 * solve has to know about it: solved on the bulk radius alone, an ion on the cell boundary
 * projects 0.16 nm past what the framing reserved.
 */
export const ION_RADIUS_NM = 0.21;

/**
 * Everything about the scene that does not change from frame to frame: which atom belongs to
 * which molecule, how big each thing is drawn, the corners of the cell, the camera's packed input.
 */
export function prepare(topology: ElectrolyteTopology, frames: Float32Array[]) {
  const first = frames[0];
  const at = (index: number) => [first[index * 3], first[index * 3 + 1], first[index * 3 + 2]];
  const focus = at(topology.focusLithium);

  // Molecules, and which one each atom belongs to. Selection downstream is molecule-granular:
  // an atom-by-atom cutoff cuts carbonates in half and leaves fragments floating in the frame.
  const residueAtoms = new Map<number, number[]>();
  topology.residueIds.forEach((residue, atom) => {
    const list = residueAtoms.get(residue);
    if (list) list.push(atom); else residueAtoms.set(residue, [atom]);
  });
  const molecules = [...residueAtoms.entries()]
    .map(([residue, atoms]) => ({ residue, atoms }))
    .sort((a, b) => a.residue - b.residue);
  const focusResidue = topology.residueIds[topology.focusLithium];
  const moleculeBonds = new Map<number, [number, number][]>();
  for (const [a, b] of topology.bonds) {
    const residue = topology.residueIds[a];
    const list = moleculeBonds.get(residue);
    if (list) list.push([a, b]); else moleculeBonds.set(residue, [[a, b]]);
  }

  // Which carbonyl oxygens the focus ion holds, under minimum image, and the molecules they
  // belong to. Those molecules are the close-up's subject.
  const coordinating = new Set<number>();
  for (const oxygen of topology.carbonylOxygens) {
    const o = at(oxygen);
    const d = Math.hypot(...[0, 1, 2].map((axis) => {
      const raw = o[axis] - focus[axis];
      return raw - topology.boxNm[axis] * Math.round(raw / topology.boxNm[axis]);
    }));
    if (d <= SHELL_CUTOFF_NM) coordinating.add(oxygen);
  }
  const shellResidues = new Set([...coordinating].map((o) => topology.residueIds[o]));
  const shell = new Set<number>();
  for (const residue of shellResidues) for (const atom of residueAtoms.get(residue)!) shell.add(atom);
  const subjectResidues = new Set([...shellResidues, focusResidue]);

  // Ball radius from the shortest bond any ball has to sit on, so no two touch.
  let shortestBond = Infinity;
  for (const residue of shellResidues) {
    for (const [a, b] of moleculeBonds.get(residue) ?? []) {
      if (topology.elements[a] === "H" || topology.elements[b] === "H") continue;
      shortestBond = Math.min(shortestBond, Math.hypot(
        first[a * 3] - first[b * 3], first[a * 3 + 1] - first[b * 3 + 1],
        first[a * 3 + 2] - first[b * 3 + 2]));
    }
  }
  const ballScale = (BALL_CLEARANCE * shortestBond) /
    (2 * Math.max(...[...shell].map((i) => VDW_NM[topology.elements[i]] ?? 0.15)));
  const ball = (index: number) => (VDW_NM[topology.elements[index]] ?? 0.15) * ballScale;
  const markRadius = (VDW_NM.O ?? 0.16) * ballScale * MARK_TO_BALL;
  const stickRadius = (VDW_NM.C ?? 0.17) * ballScale * STICK_TO_BALL;
  // The focus ion at its own van der Waals radius: three times a ball, so it reads as the
  // subject, and still clearing the 1.98 A Li-O contact once a marked oxygen is added to it.
  const focusRadius = VDW_NM.Li ?? 0.13;

  // Atoms grouped by element, because an impostor layer carries one colour and one radius.
  const bulkRadius = (index: number) => (VDW_NM[topology.elements[index]] ?? 0.15) * BULK_SCALE;
  const bulkGroups = [...new Set(topology.elements)].filter((e) => e !== "Li").map((element) => ({
    element,
    radius: (VDW_NM[element] ?? 0.15) * BULK_SCALE,
    color: ELEMENT_COLOR[element] ?? SLATE,
    indices: Int32Array.from(topology.elements.flatMap((e, i) => (e === element ? [i] : []))),
  }));
  const bulkStickRadius = (VDW_NM.C ?? 0.17) * BULK_SCALE * STICK_TO_BALL;
  const cellBonds = Int32Array.from(topology.bonds.flat());

  // Centre the cell on the atoms. The coordinates are wrapped to the image nearest the focus
  // ion, so the cloud's own centre is the cell centre.
  const cellCenter = [0, 1, 2].map((axis) => {
    let sum = 0;
    for (let i = 0; i < topology.atomCount; i++) sum += first[i * 3 + axis];
    return sum / topology.atomCount;
  }) as [number, number, number];
  // Corner v takes the + side of axis n where bit n of v is set.
  const cellCorners = Array.from({ length: 8 }, (_, v) => cellCenter.map((middle, axis) =>
    middle + ((v >> axis) & 1 ? 0.5 : -0.5) * topology.boxNm[axis]) as [number, number, number]);
  const cornersPacked = cameraFrame(cellCorners.flat(), cellCenter, () => 0, [0, 1, 2, 3, 4, 5, 6, 7]);
  const lithium = new Set(topology.lithium);
  const atomsPacked = packCellBounds(frames, cellCenter,
                                     (i) => (lithium.has(i) ? ION_RADIUS_NM : bulkRadius(i)));
  const cellPacked = new Float32Array(atomsPacked.length + cornersPacked.length);
  cellPacked.set(atomsPacked);
  cellPacked.set(cornersPacked, atomsPacked.length);

  // The close-up's camera input, over every frame rather than the one drawn. Solved per frame the
  // camera tracks the subject's own thermal motion, which moves the whole picture 40 px peak to
  // peak on an 836 px canvas.
  const subjectAtoms = [topology.focusLithium, ...shell];
  const subjectCenter = [0, 1, 2].map((axis) => {
    let sum = 0;
    for (const frame of frames) for (const i of subjectAtoms) sum += frame[i * 3 + axis];
    return sum / (frames.length * subjectAtoms.length);
  }) as [number, number, number];
  const drawnSubjectRadius = (index: number) =>
    index === topology.focusLithium ? focusRadius
      : coordinating.has(index) ? markRadius : ball(index);
  const subjectPacked = new Float32Array(frames.length * subjectAtoms.length * 4);
  frames.forEach((frame, f) => {
    subjectPacked.set(cameraFrame(frame, subjectCenter, drawnSubjectRadius, subjectAtoms),
                      f * subjectAtoms.length * 4);
  });

  return { molecules, moleculeBonds, subjectResidues, shell, coordinating,
           ball, markRadius, stickRadius, focusRadius, bulkGroups, bulkRadius, bulkStickRadius,
           cellBonds, cellCorners, cellCenter, cellPacked, cornersPacked, subjectCenter, subjectPacked,
           smoothedBucket: buildSmoothedBuckets(topology.coordination.perFrame, topology.framePs) };
}

export type Prepared = ReturnType<typeof prepare>;
