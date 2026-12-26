/**
 * The SCF density ramp: this iteration's density against the converged one, low to high.
 *
 * cmasher's `tropical`, sampled at nine stops. Directed and sequential, which is what the
 * quantity is - one number running from below the converged density to above it. The middle stop
 * is no difference at all, and `PALE` paints the converged density with it. A map that diverges
 * from the middle can span plenty of hue with none of it ordered, and a reader cannot rank that.
 *
 * Nine stops rather than five because tropical turns through magenta, red, amber, green and cyan;
 * straight-line interpolation across a quarter of that span cuts the corners off the hue path.
 *
 * Hex rather than Color, and in a module that leaves Mol* out, because the legend beside the
 * canvas paints the same ramp in CSS.
 */
export const DENSITY_RAMP = [
  "#900ea5", "#b70681", "#d2264f", "#d95624", "#cf8203", "#b3ab23", "#7cd160", "#2cecb0", "#44fcfc",
] as const;
