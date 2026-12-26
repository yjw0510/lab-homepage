import type { ElectrolyteTopology } from "../allatom/electrolyteData";

/** Seconds the loop takes to run the trajectory once. It then runs it back, seamlessly. */
const LOOP_SECONDS = 20;

/** How far past a band edge the smoothed count must go before an ion changes colour. */
const BAND_HYSTERESIS = 0.25;

/**
 * One uint16 frame on a fixed grid, then int8 differences on the same grid. Absolute positions at
 * this many frames weigh twice as much, and because the differences are exact integers on the
 * grid, replaying them cannot drift.
 */
export function decodeKeyframes(topology: ElectrolyteTopology, buffer: ArrayBuffer): Float32Array[] {
  const stride = topology.atomCount * 3;
  const { offsetNm, scaleNm } = topology.quantization;
  const base = new Uint16Array(buffer, 0, stride);
  const deltas = new Int8Array(buffer, stride * 2);
  const grid = new Int32Array(stride);
  const keyframes: Float32Array[] = [];
  for (let f = 0; f < topology.frameCount; f++) {
    for (let i = 0; i < stride; i++) {
      grid[i] = f === 0 ? base[i] : grid[i] + deltas[(f - 1) * stride + i];
    }
    const positions = new Float32Array(stride);
    for (let i = 0; i < stride; i++) positions[i] = grid[i] * scaleNm + offsetNm;
    keyframes.push(positions);
  }
  return keyframes;
}

/**
 * Write the configuration at `elapsed` seconds of the loop into `scratch`, and return where that
 * falls on the keyframe axis.
 *
 * Playback follows the clock and interpolates between two keyframes, so the loop takes
 * LOOP_SECONDS whether the browser commits 60 frames a second or 20. The second half of the
 * period runs the same keyframes backwards, which joins at both ends.
 */
export function interpolateFrame(keyframes: Float32Array[], elapsed: number, scratch: Float32Array): number {
  const cycle = (elapsed / LOOP_SECONDS) % 2;
  const travel = cycle < 1 ? cycle : 2 - cycle;
  const position = travel * (keyframes.length - 1);
  const lower = Math.min(keyframes.length - 2, Math.floor(position));
  const blend = position - lower;
  const a = keyframes[lower];
  const b = keyframes[lower + 1];
  for (let i = 0; i < scratch.length; i++) scratch[i] = a[i] + (b[i] - a[i]) * blend;
  return position;
}

/**
 * Which colour band each ion is in, frame by frame: 0 under-, 1 at-, 2 over-coordinated.
 *
 * The raw count is averaged over +-0.5 ps, because a hard 2.8 A cutoff makes an oxygen sitting on
 * the boundary flip the ion between two colours at frame rate. A band, once entered, is held until
 * the average clears the threshold by BAND_HYSTERESIS: with averaging alone, 7 of the 28
 * excursions into the over-coordinated band on this trajectory last 300 ms or less on screen. At
 * 0.25 all of those are gone and the population barely moves, from 18.9/79.1/2.0 to
 * 18.8/79.3/1.9 per cent. At 0.5 the over-coordinated band is gone altogether.
 */
export function buildSmoothedBuckets(raw: number[][], framePs: number): number[][] {
  const halfWidth = Math.max(1, Math.round(0.5 / framePs));
  const held = new Array<number>(raw[0]?.length ?? 0).fill(1);
  return raw.map((counts, f) => counts.map((_, ion) => {
    let sum = 0;
    for (let k = -halfWidth; k <= halfWidth; k++) {
      sum += raw[Math.min(raw.length - 1, Math.max(0, f + k))][ion];
    }
    const mean = sum / (2 * halfWidth + 1);
    const band = held[ion];
    const low = 3.5 + (band === 0 ? BAND_HYSTERESIS : band === 1 ? -BAND_HYSTERESIS : 0);
    const high = 4.5 + (band === 2 ? -BAND_HYSTERESIS : band === 1 ? BAND_HYSTERESIS : 0);
    held[ion] = mean < low ? 0 : mean < high ? 1 : 2;
    return held[ion];
  }));
}
