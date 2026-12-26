/** Density update as the slider and the scene caption number it. */
export interface ScfSnapshotMeta {
  index: number;
  iteration: number;
  label: string;
}

/** What the chart in the mechanism panel reads from scf.json. */
export interface ScfConvergenceData {
  trajectory: Array<{ iteration: number; deltaE: number | null }>;
  threshold: number;
}

/** What the chart in the rail reads from scf.json. `trajectory` is optional here and `deltaE`
 *  is not, the reverse of ScfConvergenceData, so the two charts accept different responses. */
export interface ScfPlotData {
  deltaE: number[];
  trajectory?: ScfConvergenceData["trajectory"];
  threshold: number;
}

/**
 * Shown for the frame or two before scf.json arrives, and permanently if that fetch fails.
 * Sampled from the run in scf.json, so the curve keeps its shape and range when the response
 * replaces it.
 */
export const SCF_FALLBACK: ScfConvergenceData = {
  trajectory: [
    { iteration: 1, deltaE: null },
    { iteration: 2, deltaE: 1275.8398222322 },
    { iteration: 4, deltaE: 380.8553959527 },
    { iteration: 6, deltaE: 151.0666257163 },
    { iteration: 8, deltaE: 77.1386560472 },
    { iteration: 10, deltaE: 54.5315939654 },
    { iteration: 14, deltaE: 26.8227314605 },
    { iteration: 20, deltaE: 8.817025638 },
    { iteration: 30, deltaE: 1.3175500041 },
    { iteration: 45, deltaE: 2.262e-7 },
    { iteration: 59, deltaE: 1.6e-9 },
  ],
  threshold: 1e-8,
};

export const SCF_PLOT_FALLBACK: ScfPlotData = {
  ...SCF_FALLBACK,
  deltaE: SCF_FALLBACK.trajectory.flatMap(({ deltaE }) => (deltaE === null ? [] : [deltaE])),
};

/** The mechanism panel takes a response only when every trajectory entry is a number or null. */
export function parseScfConvergence(response: unknown): ScfConvergenceData | null {
  const next = response as Partial<ScfConvergenceData> | null | undefined;
  if (
    !Array.isArray(next?.trajectory) ||
    !next.trajectory.every((point) => point?.deltaE === null || typeof point?.deltaE === "number") ||
    typeof next.threshold !== "number"
  ) {
    return null;
  }
  return { trajectory: next.trajectory, threshold: next.threshold };
}

/** The rail plot takes any response with a `deltaE` array and a threshold. */
export function parseScfPlotData(response: unknown): ScfPlotData | null {
  const next = response as Partial<ScfPlotData> | null | undefined;
  return Array.isArray(next?.deltaE) && typeof next.threshold === "number"
    ? (next as ScfPlotData)
    : null;
}
