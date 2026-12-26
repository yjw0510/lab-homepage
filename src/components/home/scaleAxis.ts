import { LINE } from "@/lib/lineWeight";

/** Geometry of the home page's length axis: log10 of a length, 0.1 nm at the left end and 1 µm at
 *  the right. The large ruler, the span bars and the small ruler of each row all take their
 *  positions from `axisX`. Lengths are in nm, positions in CSS px. */

export const AXIS_START = 0.1;
export const AXIS_END = 1000;
const DECADES = 4;

export function axisX(nm: number, width: number): number {
  return (width * Math.log10(nm / AXIS_START)) / DECADES;
}

/** Reads a method's range, in nm, from its `scale` front matter: "1-10 nm", "10 nm - 1 μm". */
export function parseRange(scale: string): [low: number, high: number] {
  // The front matter may spell micro as the Greek letter or as the micro sign.
  const match = scale.match(/^([\d.]+)(?: ([nμµ])m)? ?- ?([\d.]+) ([nμµ])m$/);
  if (!match) throw new Error(`Unreadable length range: ${scale}`);
  const [, low, lowPrefix, high, highPrefix] = match;
  const toNm = (value: string, prefix: string) => Number(value) * (prefix === "n" ? 1 : 1000);
  return [toNm(low, lowPrefix ?? highPrefix), toNm(high, highPrefix)];
}

/** 0 a power of ten, 1 twice or five times it, 2 another whole multiple, 3 a subdivision. */
type Grade = 0 | 1 | 2 | 3;
export interface Tick {
  nm: number;
  grade: Grade;
}

/** `fine` divides the gaps between whole multiples, more where they are wider. `sparse` keeps only
 *  the powers of ten and their multiples of two and five. */
export function axisTicks(detail: "fine" | "whole" | "sparse"): Tick[] {
  const ticks: Tick[] = [];
  const push = (nm: number, grade: Grade) => ticks.push({ nm: Number(nm.toPrecision(3)), grade });
  for (let decade = 0; decade < DECADES; decade += 1) {
    const base = AXIS_START * 10 ** decade;
    for (let k = 1; k <= 9; k += 1) {
      const grade = k === 1 ? 0 : k === 2 || k === 5 ? 1 : 2;
      if (grade === 2 && detail === "sparse") continue;
      push(k * base, grade);
      if (detail !== "fine") continue;
      const parts = k === 1 ? 10 : k < 5 ? 5 : 2;
      for (let part = 1; part < parts; part += 1) push((k + part / parts) * base, 3);
    }
  }
  push(AXIS_END, 0);
  return ticks;
}

/** Centre of a tick's stroke. Inside the axis that is the coordinate itself. The two end ticks lie
 *  within the axis, with their outer faces on its ends. */
export function tickX({ nm }: Tick, width: number, weight: number): number {
  if (nm === AXIS_START) return weight / 2;
  if (nm === AXIS_END) return width - weight / 2;
  return axisX(nm, width);
}

/** The ticks of one grade as a single path from the face of the baseline. */
export function tickPath(ticks: Tick[], width: number, weight: number, from: number, length: number): string {
  return ticks.map((tick) => `M${px(tickX(tick, width, weight))} ${px(from)}v${px(length)}`).join("");
}

/** A span bar with a jaw at each end. Every edge lies inside the span, so two bars that share a
 *  boundary meet on it without overlapping. */
export function barPath(start: number, end: number, y: number, jaw: number): string {
  const reach = jaw + 4;
  const half = LINE.strong / 2;
  const side = reach - half;
  return (
    `M${px(start)} ${px(y - reach)}h${jaw}v${side}H${px(end - jaw)}v${-side}h${jaw}` +
    `v${2 * reach}h${-jaw}v${-side}H${px(start + jaw)}v${side}h${-jaw}Z`
  );
}

/** A connector that leaves `from` along `normal` and arrives at `to` straight down. */
export function connectorPath(
  [x0, y0]: readonly [number, number],
  [x1, y1]: readonly [number, number],
  [nx, ny]: readonly [number, number] = [0, 1],
): string {
  const reach = (y1 - y0) / 2;
  return `M${px(x0)} ${px(y0)}C${px(x0 + (reach * nx) / ny)} ${px(y0 + reach)} ${px(x1)} ${px(y1 - reach)} ${px(x1)} ${px(y1)}`;
}

export function px(value: number): number {
  return Number(value.toFixed(3));
}

/** Base step of the instrument. */
const Q = 4;

export interface Box {
  /** Width of the page column. */
  width: number;
  /** One column, as `md` in the stylesheet: the specimens carry their labels on top. */
  stacked: boolean;
  /** Below `lg`: the specimens take their short names. */
  compact: boolean;
}

/** Vertical layout of the ruler block. `height` is where the first method row starts. */
export function rulerLayout({ width, stacked, compact }: Box) {
  const decade = width / DECADES;
  const specimenY = (stacked ? 18 : 9) * Q;
  // What is left of a decade beside the specimen's own label, at the frame's 112:64.
  const room = (stacked ? 4 : compact ? 23 : 30) * Q;
  const specimenHeight = Math.min((stacked ? 12 : 16) * Q, ((decade - room) * 64) / 112);
  const caliperY = specimenY + Q * Math.ceil(specimenHeight / (2 * Q)) + 3 * Q;
  const axisY = caliperY + (stacked ? 7 : 9) * Q;
  const upperBar = axisY + 20 * Q;
  const lowerBar = upperBar + 6 * Q;
  return { decade, specimenY, specimenHeight, caliperY, axisY, upperBar, lowerBar, height: lowerBar + 12 * Q };
}
