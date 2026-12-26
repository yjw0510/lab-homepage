/** Lengths in CSS px, worked out from the measured stage. */
export interface StageLayout {
  /** The three panels stand under one another, each with a height of its own. */
  stacked: boolean;
  /** Columns too narrow for a symbol beside a molecule. */
  tight: boolean;
  /** Smaller captions, for narrow columns and for a low stage. */
  small: boolean;
  padY: number;
  gap: number;
  /** Panel width inside its two 1px borders. */
  width: number;
  /** Inset of text and rules from the panel's border. */
  side: number;
  /** Height of one neighbour row in the second scene. */
  pitch: number;
  /** Interpolates a vertical length between the low and the roomy stage. */
  grow: (low: number, roomy: number) => number;
}

/** Stage heights between which every vertical length is interpolated. 547px is what the frame
 *  leaves at 1440×900. English captions take more lines, so the same spacing needs a taller stage.
 *  Above the roomy height the rows and the pictures keep growing. */
const LOW_STAGE = { ko: 547, en: 640 };
const ROOMY_RISE = 220;
const PANEL_BORDERS = 2;
const ROW_GAP = 44;
const STACKED_GAP = 48;
/** Same inset as the caption strip and the rail of the frame around the stage. */
export const STAGE_INSET = 24;

/** On a phone or a tablet the page scrolls and the scene sets its own height. From this width the
 *  three panels still fit side by side there. */
const SIDE_BY_SIDE_WIDTH = 640;
const UNBOUND_HEIGHT = 772;

/** `boundHeight` is null when nothing outside the scene limits its height. */
export function stageShape(stageWidth: number, boundHeight: number | null) {
  return {
    stacked: boundHeight === null && stageWidth < SIDE_BY_SIDE_WIDTH,
    height: boundHeight ?? UNBOUND_HEIGHT,
  };
}

export function stageLayout(stageWidth: number, stageHeight: number, stacked: boolean, ko: boolean): StageLayout {
  const rise = stageHeight - LOW_STAGE[ko ? "ko" : "en"];
  const air = stacked ? 1 : Math.max(0, Math.min(1, rise / ROOMY_RISE));
  const grow = (low: number, roomy: number) => Math.round(low + (roomy - low) * air);
  const usable = stageWidth - 2 * STAGE_INSET;
  let gap = stacked ? STACKED_GAP : ROW_GAP;
  let outer = usable;
  if (!stacked) {
    outer = Math.floor((usable - 2 * gap) / 3);
    // Whole pixels everywhere, and the outer borders exactly on the inset: what the three panels
    // leave over goes to the two gaps, so it has to be even.
    if ((usable - 3 * outer) % 2) outer -= 1;
    gap = (usable - 3 * outer) / 2;
  }
  const width = outer - PANEL_BORDERS;
  const tight = width < 218;
  return {
    stacked,
    tight,
    small: tight || air < 0.5,
    padY: grow(12, STAGE_INSET),
    gap,
    width,
    side: tight ? 10 : 16,
    pitch: stacked ? 24 : grow(12, 15) + Math.min(7, Math.max(0, Math.floor((rise - ROOMY_RISE) / 40))),
    grow,
  };
}
