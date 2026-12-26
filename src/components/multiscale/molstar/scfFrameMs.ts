import { MULTISCALE_MOTION } from "../visualRules";

/**
 * How long iteration `index` of `count` stays on screen.
 *
 * Geometric between the two holds in MULTISCALE_MOTION, so the ratio between one frame's hold and
 * the next is constant. That matches the sequence: the 98th-percentile density change falls by
 * about a decade and a half from the first third of the run to the last, so a constant hold spent
 * most of the loop on frames that differ from their neighbour by 1e-5.
 */
export function scfFrameMs(index: number, count: number) {
  const { scfFirstFrameMs: first, scfLastFrameMs: last } = MULTISCALE_MOTION;
  if (count < 2) return first;
  const t = Math.max(0, Math.min(1, index / (count - 1)));
  return Math.round(first * (last / first) ** t);
}
