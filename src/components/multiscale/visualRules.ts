export const MULTISCALE_TYPE = {
  panelTitle: "text-lg font-semibold leading-7 text-foreground",
  semititle: "text-base font-semibold leading-6 text-foreground",
  description: "text-[0.9375rem] leading-6 text-muted-foreground",
  body: "text-base leading-6 text-foreground",
  metadata: "type-mono-meta text-xs tracking-[0.08em] text-muted-foreground",
  metric: "type-quiet text-3xl text-foreground",
  formula: "text-[1.5rem] text-foreground",
  formulaCompact: "text-[1.125rem] text-foreground",
  schematicTitle: "text-sm font-semibold leading-5 text-foreground",
  schematicCaption: "text-[0.8125rem] leading-5 text-muted-foreground",
  schematicMeta: "type-mono-meta text-xs leading-4 tracking-[0.06em] text-muted-foreground",
} as const;

export const MULTISCALE_PANEL = {
  surface: "border border-border bg-surface-raised/95 text-foreground",
  desktopOverlay:
    "absolute bottom-5 left-4 right-4 sm:bottom-8 sm:left-8 sm:right-8",
  mobileBand: "relative m-3",
  divider: "border-border",
} as const;

/**
 * The desktop frame. The stage and the rail meet on the eighth of the twelve column boundaries and
 * share four rows: the title and the tabs, the scene's key and camera, the scene, the panel under
 * it and the pager. It fills the screen under the masthead (4rem and its 1px rule) and grows past
 * it where the rows need more. The loading placeholder draws the same grid.
 */
export const MULTISCALE_FRAME =
  "grid min-h-[min(100dvh-4rem-1px,1440px)] w-full max-w-[2880px] grid-cols-[minmax(0,8fr)_minmax(0,4fr)] grid-rows-[auto_4rem_minmax(18rem,1fr)_auto]";

/**
 * Height of a 3D scene on a phone: four fifths of the screen's width where the screen is upright,
 * and less on a short one. `svh`, because the height must not follow a collapsing browser toolbar.
 */
export const MOBILE_STAGE_HEIGHT = "clamp(60vw, 48svh, 80vw)";

/** Height of the two MLFF pages on a phone, per sceneKey. Their panels are stacked there. */
export const MOBILE_SCENE_HEIGHT: Record<string, number> = {
  L1_why: 1382,
  L5_energy_force: 1497,
};

export const MULTISCALE_MOTION = {
  stateCycleMs: 3000,
  outputCycleMs: 2400,
  // Every SCF frame is shown, but not for equally long. The density moves a lot over the first
  // few iterations and almost not at all over the last twenty, so a fixed hold spent most of the
  // loop on frames that look identical. These are the first and last holds; the ones between
  // decay geometrically, the same way the iteration-to-iteration change does.
  scfFirstFrameMs: 330,
  scfLastFrameMs: 45,
  finalStateHoldMs: 1800,
  stateTransition: "transition-opacity duration-300",
} as const;
