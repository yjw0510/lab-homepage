"use client";

import { useEffect, useState } from "react";
import { decodeFloat32 } from "./binaryLoader";
import { BASE, cachedAsset, cachedBinary, cachedJson } from "./assetCache";
import type { DNAManifest, AATopology, CGTopology } from "./types";

export { cachedJson } from "./assetCache";

export interface DNAAssets {
  manifest: DNAManifest | null;
  aaPositions: Float32Array | null;
  aaTopology: AATopology | null;
  cgPositions: Float32Array | null;
  cgTrajectory: Float32Array | null;
  cgTopology: CGTopology | null;
  /** The collective trajectory will not arrive; the still frame stands without a loading status. */
  cgTrajectoryFailed: boolean;
}

export type DNAAssetMode = "mapping" | "collective" | null;

const EMPTY_ASSETS: DNAAssets = {
  manifest: null,
  aaPositions: null,
  aaTopology: null,
  cgPositions: null,
  cgTrajectory: null,
  cgTopology: null,
  cgTrajectoryFailed: false,
};

export function useDNAAssets(mode: DNAAssetMode): DNAAssets {
  const [assets, setAssets] = useState<DNAAssets>(EMPTY_ASSETS);

  useEffect(() => {
    let active = true;
    if (!mode) return;

    const manifestRequest = cachedJson<DNAManifest>(`${BASE}/manifest.json`);
    const request = mode === "mapping"
      ? Promise.all([
          manifestRequest,
          cachedBinary(`${BASE}/aa/positions.bin`).then(decodeFloat32),
          cachedJson<AATopology>(`${BASE}/aa/topology.json`),
        ]).then(([manifest, aaPositions, aaTopology]) => ({
          ...EMPTY_ASSETS,
          manifest,
          aaPositions,
          aaTopology,
        }))
      : Promise.all([
          manifestRequest,
          cachedBinary(`${BASE}/cg/positions.bin`).then(decodeFloat32),
          cachedJson<CGTopology>(`${BASE}/cg/topology.json`),
        ]).then(([manifest, cgPositions, cgTopology]) => ({
          ...EMPTY_ASSETS,
          manifest,
          cgPositions,
          cgTopology,
        }));

    // The collective page draws its first frame from the small assets above and starts moving
    // when the trajectory lands. Awaiting all four together held the trajectory download (48 MB
    // before it was quantized) in front of a 96 KB frame, and the stage stayed empty until the
    // whole file was in. The trajectory is requested after them so it does not slow them down.
    const loaded = request
      .then((nextAssets) => {
        if (active) setAssets(nextAssets);
        return nextAssets;
      })
      .catch(() => {
        if (active) setAssets({ ...EMPTY_ASSETS, cgTrajectoryFailed: mode === "collective" });
        return null;
      });

    if (mode === "collective") {
      loaded.then((base) => {
        if (!base) return;
        const entry = base.manifest?.assets?.cg_trajectory;
        // A failed trajectory leaves the still frame on screen and clears the loading status.
        const fail = () => {
          if (active) setAssets({ ...base, cgTrajectoryFailed: true });
        };
        if (!entry) {
          fail();
          return;
        }
        cachedAsset(entry)
          .then((cgTrajectory) => {
            if (active) setAssets({ ...base, cgTrajectory });
          })
          .catch(fail);
      });
    }

    return () => {
      active = false;
    };
  }, [mode]);

  return assets;
}
