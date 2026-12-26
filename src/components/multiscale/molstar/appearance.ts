import { Color } from "molstar/lib/mol-util/color/color.js";
import { DENSITY_RAMP } from "../densityRamp";
import type { ColorValue, ValueScale } from "./sceneTypes";

export const BACKGROUND = Color.fromHexStyle("#0a0909");
export const SLATE = Color.fromHexStyle("#9ca3af");
export const WHITE = Color.fromHexStyle("#f8fafc");
export const CARBON = Color.fromHexStyle("#3d4552");
export const NITROGEN = Color.fromHexStyle("#2563eb");
export const OXYGEN = Color.fromHexStyle("#ef4444");
export const HYDROGEN = Color.fromHexStyle("#f3f4f6");
export const CYAN = Color.fromHexStyle("#06b6d4");
export const PURPLE = Color.fromHexStyle("#8b5cf6");
export const RED = Color.fromHexStyle("#fb7185");
export const GREEN = Color.fromHexStyle("#22c55e");
export const AMBER = Color.fromHexStyle("#fbbf24");
export const ORANGE = Color.fromHexStyle("#f97316");
export const BLUE = Color.fromHexStyle("#2f74ff");

const RAMP = DENSITY_RAMP.map((hex) => Color.fromHexStyle(hex));
export const PALE = RAMP[(RAMP.length - 1) / 2];

/**
 * The surface the DFT and electrolyte stages draw atoms and bonds with.
 *
 * Matte and non-metallic, so a sphere reads by its silhouette and one soft highlight rather than
 * by a reflection that moves when the camera does. Shared, because a shift as small as 0.08 in
 * metalness, 0.03 in bumpiness and 0.02 in emissive makes the same molecule look like a different
 * material. The MLFF panels set their own per layer.
 */
export const ATOM_MATERIAL = { metalness: 0, roughness: 0.45, bumpiness: 0 };

export const ELEMENT_COLORS: Record<string, ColorValue> = {
  C: CARBON,
  N: NITROGEN,
  O: OXYGEN,
  H: HYDROGEN,
  Mg: GREEN,
};

/**
 * Position `value` on DENSITY_RAMP through `scale`.
 *
 * The layer's own colour does not enter it. On a sequential map every value including zero has
 * a colour of its own, so mixing the layer colour back in would flatten the middle of the scale
 * towards whatever that layer happened to be.
 */
export function valueColor(value: number, scale: ValueScale | undefined): ColorValue {
  const t = !scale || scale.knee <= 0
    ? 0
    : scale.amp * Math.max(-1, Math.min(1, Math.asinh(value / scale.knee) / scale.norm));
  const at = ((t + 1) / 2) * (RAMP.length - 1);
  const step = Math.min(RAMP.length - 2, Math.floor(at));
  return mixColor(RAMP[step], RAMP[step + 1], at - step);
}

export function mixColor(a: ColorValue, b: ColorValue, t: number) {
  return Color.interpolate(a, b, Math.max(0, Math.min(1, t)));
}
