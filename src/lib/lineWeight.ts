/** Stroke widths in rendered CSS px, one √2 step apart (DESIGN.md §3c).
 *  Same values as --line-* in globals.css. */
export const LINE = {
  hair: 0.7,
  thin: 1,
  medium: 1.4,
  strong: 2,
  heavy: 2.8,
  bold: 4,
} as const;

/** Converts a width in rendered CSS px to user units of a viewBox. Needed where
 *  `vectorEffect="non-scaling-stroke"` cannot be used: animated `pathLength`, moving dashes and
 *  strokes that carry a marker. */
export function lineUnits(weight: number, viewBoxWidth: number, renderedWidth: number): number {
  // A measured box reads 0 until its first layout, and an infinite stroke-width is invalid.
  if (renderedWidth <= 0) return weight;
  return (weight * viewBoxWidth) / renderedWidth;
}
