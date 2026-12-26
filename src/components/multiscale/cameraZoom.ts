import { BASE_ZOOM_INDEX, getViewSpec, MAX_ZOOM_INDEX } from "./multiscaleViewSchedule";
import type { LevelId } from "./scrollState";

export type CameraAction = "zoomIn" | "zoomOut" | "fit" | "reset";

/** Fit frames the scene at its rest size, which Reset also does on every level. Where the two are
 *  the same action (meso) only Reset is offered, and the MLFF pages have no camera. */
export function cameraActionsFor(level: LevelId): CameraAction[] {
  if (level === "mlff") return [];
  return level === "meso" ? ["zoomOut", "zoomIn", "reset"] : ["zoomOut", "zoomIn", "fit", "reset"];
}

/** Camera distances of the DFT and meso buttons, as multiples of the distance at rest. */
const LADDER = getViewSpec("dft", 0).zoomLadder;

/** One press of the all-atom buttons scales the camera distance by this (molstar/camera.ts). */
const ALL_ATOM_FACTOR = { zoomIn: 0.86, zoomOut: 1.18 };

export const MAX_MAGNIFICATION = 1 / LADDER[0];
export const MIN_MAGNIFICATION = 1 / LADDER[MAX_ZOOM_INDEX];

/**
 * The scene's size after a button is pressed, as a multiple of its size at rest. The Mol* stages
 * answer their buttons but do not report the camera back, and those buttons are the only zoom they
 * have with a mouse, so the count of presses is the reading.
 */
export function magnificationAfter(level: LevelId, current: number, action: CameraAction) {
  if (action === "fit" || action === "reset") return 1;
  if (level === "allatom") return current / ALL_ATOM_FACTOR[action];
  const rung = LADDER.reduce(
    (best, distance, index) =>
      Math.abs(1 / distance - current) < Math.abs(1 / LADDER[best] - current) ? index : best,
    BASE_ZOOM_INDEX,
  );
  const next = action === "zoomIn" ? Math.max(0, rung - 1) : Math.min(MAX_ZOOM_INDEX, rung + 1);
  return 1 / LADDER[next];
}

/** Whether the button still has somewhere to go. The all-atom camera has no last rung. */
export function canZoom(level: LevelId, magnification: number, action: "zoomIn" | "zoomOut") {
  if (level === "allatom") return true;
  return action === "zoomIn"
    ? magnification < MAX_MAGNIFICATION - 1e-6
    : magnification > MIN_MAGNIFICATION + 1e-6;
}
