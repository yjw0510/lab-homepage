"use client";

import { useEffect, useMemo, useState } from "react";
import { withBasePath } from "@/lib/basePath";
import { AtomLayer } from "../layers/AtomLayer";
import { BondLayer } from "../layers/BondLayer";
import { BeadLayer } from "../layers/BeadLayer";
import { decodeFloat32 } from "../binaryLoader";
import type { DNAAssets } from "../useDNAAssets";
import { ballAndStick, shortestHeavyBond } from "../../ballAndStick";
import { loopPhase, morphAppearance } from "./morphTimeline";

function centerOf(positions: Float32Array | null): [number, number, number] {
  if (!positions || positions.length < 3) return [0, 0, 0];
  const n = positions.length / 3;
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < n; i++) {
    x += positions[i * 3];
    y += positions[i * 3 + 1];
    z += positions[i * 3 + 2];
  }
  return [x / n, y / n, z / n];
}

/**
 * The bead chain is one strand of 36, and consecutive beads are the bonded pair: measured on
 * `bp_beads.bin`, the next bead is the nearest bead for all 36, at a median 0.3552 apart, which
 * is the B-DNA rise. So the connectivity is the index order and needs no file of its own.
 */
const BEAD_BONDS: [number, number][] =
  Array.from({ length: 35 }, (_, i) => [i, i + 1]);

/**
 * Every bead is the same kind of site, one per base pair, so every bead takes one colour. Left
 * to BeadLayer's `i % 12` fallback the strand cycled through twelve hues, which read as twelve
 * bead types here and, since colour means chain identity on the next page, as 36 tiny chains.
 */
const ONE_CHAIN: number[] = Array(36).fill(0);

/**
 * M2 mapping motif: atomistic-derived teaching chain fades into its 36
 * representative beads. A separate system from the 8,000-bead melt of the
 * collective page.
 */
export function Page2Morph({
  assets,
  reducedMotion = false,
}: {
  assets: DNAAssets;
  reducedMotion?: boolean;
}) {
  const [bpBeads, setBpBeads] = useState<Float32Array | null>(null);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    fetch(withBasePath("/data/dna/cg/bp_beads.bin"))
      .then((response) => response.arrayBuffer())
      .then((buffer) => setBpBeads(decodeFloat32(buffer)))
      .catch(() => {});
  }, []);

  // The clock starts when there is something to draw, not at mount.
  const ready = Boolean(assets.aaPositions && assets.aaTopology && bpBeads);

  useEffect(() => {
    if (reducedMotion || !ready) return;
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      setPhase(loopPhase(now - started));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, ready]);

  // The one place that knows this scene's bond lengths, so the one place the ball-and-stick
  // rule can be measured.
  const geometry = useMemo(() => {
    const p = assets.aaPositions;
    const t = assets.aaTopology;
    if (!p || !t) return null;
    return ballAndStick(shortestHeavyBond(p, t.bonds, t.elements), t.elements);
  }, [assets.aaPositions, assets.aaTopology]);

  const atomCenter = useMemo(() => centerOf(assets.aaPositions), [assets.aaPositions]);
  const beadCenter = useMemo(() => centerOf(bpBeads), [bpBeads]);

  if (!assets.aaPositions || !assets.aaTopology || !bpBeads || !geometry) return null;

  const { atomOpacity, atomScale, bondOpacity, beadOpacity, beadRadius } =
    morphAppearance(reducedMotion ? 1 : phase);

  return (
    <group>
      <AtomLayer
        positions={assets.aaPositions}
        elements={assets.aaTopology.elements}
        opacity={atomOpacity}
        scale={atomScale}
        ball={geometry.ball}
        center={atomCenter}
      />
      <BondLayer
        positions={assets.aaPositions}
        bonds={assets.aaTopology.bonds}
        radius={geometry.stick * atomScale}
        color="#94a3b8"
        opacity={bondOpacity}
        trim={geometry.ball('C') * atomScale}
        center={atomCenter}
      />
      <group position={[-beadCenter[0], -beadCenter[1], -beadCenter[2]]}>
        <BeadLayer
          positions={bpBeads}
          duplexIds={ONE_CHAIN}
          radius={beadRadius}
          opacity={beadOpacity}
        />
        {/* The beads are a chain, not a scatter. Without the connector the mapping reads as
            36 loose markers laid over a molecule. Trimmed to the bead surface, which is why
            the trim tracks the radius while it grows. */}
        <BondLayer
          positions={bpBeads}
          bonds={BEAD_BONDS}
          radius={beadRadius * 0.34}
          color="#94a3b8"
          opacity={beadOpacity}
          trim={beadRadius}
        />
      </group>
    </group>
  );
}
