import type { ScfSnapshotMeta } from "./dft/scfData";

export interface ScfSnapshots {
  snapshots: ScfSnapshotMeta[];
  /** First update whose energy change is below the run's own stopping threshold. A run that never
   *  got there gets the number of snapshots, so none of its updates is called converged. */
  convergedFrom: number;
}

/** What the update strip reads from scf.json, or null when the response has no snapshots. */
export function parseScfSnapshots(response: unknown): ScfSnapshots | null {
  const next = response as
    | { snapshots?: unknown; threshold?: unknown; trajectory?: unknown }
    | null
    | undefined;
  if (!Array.isArray(next?.snapshots)) return null;
  const snapshots = next.snapshots.filter(
    (entry: Partial<ScfSnapshotMeta> | null) =>
      typeof entry?.index === "number" &&
      typeof entry?.iteration === "number" &&
      typeof entry?.label === "string",
  ) as ScfSnapshotMeta[];
  const { threshold } = next;
  const trajectory: Array<{ deltaE?: number | null } | null> = Array.isArray(next.trajectory)
    ? next.trajectory
    : [];
  const converged =
    typeof threshold === "number"
      ? trajectory.findIndex(
          (entry) => typeof entry?.deltaE === "number" && Math.abs(entry.deltaE) < threshold,
        )
      : -1;
  return { snapshots, convergedFrom: converged >= 0 ? converged : snapshots.length };
}
