/** The electrolyte run behind the all-atom pages, as public/data ships it. */
export const ELECTROLYTE_JSON_PATH = "/data/multiscale/allatom/electrolyte.json";

/**
 * Ion colours by coordination number: under-, at- and over-coordinated. The cell scene, its
 * legend and the plot's bars paint the same three. The whole cell is drawn behind the ions, so
 * teal and pink are hues that no element in it uses.
 */
export const COORDINATION_COLORS = ["#2dd4bf", "#facc15", "#f472d0"] as const;

/** How many carbonyl oxygens each lithium holds, summed over the run. */
export interface CoordinationSummary {
  criterionNm: number;
  mean: number;
  blockError: number;
  histogram: number[];
  ionFrames: number;
}

/** The same counts with one row per frame, which the scene colours the ions by. */
export interface Coordination extends CoordinationSummary {
  perFrame: number[][];
}

export interface ElectrolyteTopology {
  atomCount: number;
  frameCount: number;
  framePs: number;
  quantization: { offsetNm: number; scaleNm: number };
  boxNm: [number, number, number];
  elements: string[];
  residueNames: string[];
  residueIds: number[];
  bonds: [number, number][];
  focusLithium: number;
  focusShellAtoms: number[];
  lithium: number[];
  anionPhosphorus: number[];
  carbonylOxygens: number[];
  coordination: Coordination;
}
