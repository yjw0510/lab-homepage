/**
 * The replacement is the scene's whole message, so it loops: atoms held, the morph, beads
 * held, a quick return, again. Played once from mount it is over before most readers look up
 * from the text beside it. The morph's own first 0.18 is also a hold, so the atoms stand for
 * about 1.2 s in all.
 */
const ATOM_HOLD_MS = 500;
const MORPH_MS = 3800;
const BEAD_HOLD_MS = 3000;
const RETURN_MS = 1000;
const CYCLE_MS = ATOM_HOLD_MS + MORPH_MS + BEAD_HOLD_MS + RETURN_MS;

/** Morph phase, 0 = atoms and 1 = beads, at `elapsed` ms into the loop. */
export function loopPhase(elapsed: number) {
  const e = elapsed % CYCLE_MS;
  if (e < ATOM_HOLD_MS) return 0;
  if (e < ATOM_HOLD_MS + MORPH_MS) return (e - ATOM_HOLD_MS) / MORPH_MS;
  if (e < ATOM_HOLD_MS + MORPH_MS + BEAD_HOLD_MS) return 1;
  return 1 - (e - ATOM_HOLD_MS - MORPH_MS - BEAD_HOLD_MS) / RETURN_MS;
}

/** Cubic ease-out over one act of the sequence, 0 before it starts and 1 after it ends. */
const act = (t: number, from: number, to: number) => {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return 1 - Math.pow(1 - u, 3);
};

/**
 * How the two models are drawn at phase `t`.
 *
 * Three acts rather than one crossfade. Run together, the two layers dissolve into each other and
 * the picture reads as two models sharing a box; separated, it reads as one model being replaced
 * by its mapping. The atoms are held first so there is something to be replaced, and the beads
 * finish last so the eye ends on them. Nothing moves before 0.18; that gap is the hold.
 */
export function morphAppearance(t: number) {
  const handover = act(t, 0.18, 0.72); // atoms recede, beads rise
  const settle = act(t, 0.62, 1); // beads take their final size
  return {
    // The sticks hold the chain's shape at an opacity the spheres cannot, so the spheres go
    // nearly out of the way.
    atomOpacity: 1 - handover * 0.88,
    // What thins the scene. At full size the spheres composite to solid however low their opacity
    // is; at 0.26 of their radius they cover a fifteenth of the area and the chain reads as a
    // ghost the beads sit inside.
    atomScale: 1 - handover * 0.74,
    // The skeleton outlives the spheres. It is what makes the beads legible as a mapping of
    // something rather than as a new object, so it fades later and stops higher.
    bondOpacity: (1 - act(t, 0.3, 0.86) * 0.62) * 0.8,
    beadOpacity: Math.min(0.96, handover * 0.96),
    // Consecutive beads sit a median 0.3552 apart, so at the final 0.15 the pair fills 84% of the
    // run between them and the connector is a short thick joint rather than a rod.
    beadRadius: 0.075 + settle * 0.075,
  };
}
