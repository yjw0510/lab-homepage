"use client";

import { useState } from "react";
import type { MutableRefObject } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { EffectComposer, N8AO } from "@react-three/postprocessing";
import { DNAPageRouter } from "./dna/DNAPageRouter";
import type { CollectiveBounds } from "./dna/collectiveBounds";
import { MesoStageCamera } from "./MesoStageCamera";
import type { ScrollState } from "./scrollState";
import type { ResearchCameraActions } from "./molstar/shared";
import { useMultiscaleCanvasColor } from "./useMultiscaleCanvasColor";

export function MesoStage({
  scrollState,
  actionsRef,
  reducedMotion = false,
  lang = "en",
  onMagnificationChange,
}: {
  scrollState: ScrollState;
  actionsRef?: MutableRefObject<ResearchCameraActions | null>;
  reducedMotion?: boolean;
  lang?: string;
  onMagnificationChange?: (magnification: number) => void;
}) {
  const canvasColor = useMultiscaleCanvasColor();
  const [collectiveBounds, setCollectiveBounds] = useState<CollectiveBounds | null>(null);
  const [trajectoryPending, setTrajectoryPending] = useState(false);
  const ko = lang.toLowerCase().startsWith("ko");

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-surface-sunken"
      data-testid="multiscale-render-surface"
    >
      <Canvas camera={{ fov: 50, position: [2.2, 1.2, 12] }} dpr={[1, 2]} shadows={{ type: THREE.PCFShadowMap }}>
        <color attach="background" args={[canvasColor]} />
        <ambientLight intensity={0.6} color="#e2e8f0" />
        <hemisphereLight args={["#dbeafe", "#09090f", 0.55]} />
        <directionalLight
          position={[6, 8, 5]}
          intensity={1.2}
          color="#ffffff"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={0.1}
          shadow-camera-far={500}
          shadow-camera-left={-150}
          shadow-camera-right={150}
          shadow-camera-top={150}
          shadow-camera-bottom={-150}
          shadow-bias={-0.001}
        />
        <directionalLight position={[-4, 3, 6]} intensity={0.35} color="#93c5fd" />
        <directionalLight position={[2, -3, 4]} intensity={0.12} color="#fca5a5" />
        <EffectComposer>
          <N8AO
            aoRadius={4.0}
            intensity={3.5}
            distanceFalloff={0.6}
            color="#000010"
          />
        </EffectComposer>
        <MesoStageCamera
          scrollState={scrollState}
          actionsRef={actionsRef}
          collectiveBounds={collectiveBounds}
          onMagnificationChange={onMagnificationChange}
        />
        <DNAPageRouter
          scrollState={scrollState}
          reducedMotion={reducedMotion}
          onCollectiveBounds={setCollectiveBounds}
          onTrajectoryPending={setTrajectoryPending}
        />
      </Canvas>
      {/* The collective page shows a still frame while its trajectory downloads; this says
          the motion is still coming rather than leaving a frozen cloud unexplained. */}
      {trajectoryPending ? (
        <p
          role="status"
          className="type-mono-meta pointer-events-none absolute inset-x-0 bottom-4 z-[2] text-center text-xs text-muted-foreground"
        >
          {ko ? "궤적 불러오는 중" : "Loading trajectory"}
        </p>
      ) : null}
    </div>
  );
}
