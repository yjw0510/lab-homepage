import type { ScfConvergenceData } from "./dft/scfData";

/** Gap between the labelled decades. */
const DECADE_STEP = 4;

export interface ScfStripGeometry {
  /** Centre of an update: its bar, its tick, its numeral and the grip that rests on it. */
  x: (index: number) => number;
  /** Height of an energy change on the log scale. */
  y: (deltaE: number) => number;
  pitch: number;
  /** Labelled powers of ten, from the top. */
  decades: number[];
}

/**
 * Update i sits at from + i × (to - from) / (count - 1), and the slider's thumb runs between the
 * same two ends. The scale covers whole decades: the one the largest change reaches into, and one
 * below the smallest change, so the last bar still has a height.
 */
export function scfStripGeometry({
  trajectory,
  count,
  from,
  to,
  top,
  base,
  pixel = 1,
}: {
  trajectory: ScfConvergenceData["trajectory"];
  count: number;
  from: number;
  to: number;
  top: number;
  base: number;
  /** Size of one device pixel in CSS px. Centres land on its edges, so bars of an even width have
   *  sharp sides. */
  pixel?: number;
}): ScfStripGeometry {
  const changes = trajectory.flatMap(({ deltaE }) => (deltaE ? [Math.abs(deltaE)] : []));
  const upper = changes.length ? Math.ceil(Math.log10(Math.max(...changes))) : 0;
  const lower = changes.length ? Math.floor(Math.log10(Math.min(...changes))) - 1 : -1;
  const pitch = (to - from) / Math.max(1, count - 1);
  return {
    pitch,
    x: (index) => Math.round((from + index * pitch) / pixel) * pixel,
    y: (deltaE) => base - ((base - top) * (Math.log10(Math.abs(deltaE)) - lower)) / (upper - lower),
    decades: Array.from(
      { length: Math.ceil((upper - lower) / DECADE_STEP) },
      (_, i) => upper - i * DECADE_STEP,
    ),
  };
}
