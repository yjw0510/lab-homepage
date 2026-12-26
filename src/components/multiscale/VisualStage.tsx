"use client";

import type { MutableRefObject } from "react";
import type { ScrollState } from "./scrollState";
import { MesoStage } from "./MesoStage";
import { AllAtomHybridStage } from "./allatom/AllAtomHybridStage";
import { MlffSchematicStage } from "./mlff/MlffSchematicStage";
import { MolstarDftStage } from "./molstar/MolstarDftStage";
import type { ResearchCameraActions } from "./molstar/shared";
import type { AllAtomForceFieldTerm } from "./allatom/allAtomPagePolicy";
import type { DftOutputMode } from "./overlays/DftMechanism";
import { MOBILE_SCENE_HEIGHT } from "./visualRules";

export type { ResearchCameraActions } from "./molstar/shared";

export function VisualStage({
  scrollState,
  isMobile,
  actionsRef,
  dftManualSnapshotIndex,
  onDftStatusChange,
  dftScfPlaying,
  onDftScfIndexChange,
  dftOutputModeOverride,
  allAtomActiveTerm,
  lang = "en",
  sceneKey,
  reducedMotion = false,
  onMagnificationChange,
}: {
  scrollState: ScrollState;
  isMobile: boolean;
  actionsRef?: MutableRefObject<ResearchCameraActions | null>;
  dftManualSnapshotIndex?: number | null;
  onDftStatusChange?: (status: string) => void;
  dftScfPlaying?: boolean;
  onDftScfIndexChange?: (index: number) => void;
  /** The surface the reader picked on the DFT outputs page; null leaves the stage cycling. */
  dftOutputModeOverride?: DftOutputMode | null;
  allAtomActiveTerm?: AllAtomForceFieldTerm | null;
  lang?: string;
  sceneKey: string;
  reducedMotion?: boolean;
  /** Reported by the meso stage, whose wheel zooms as well as its buttons. */
  onMagnificationChange?: (magnification: number) => void;
}) {
  // The frame gives a 3D scene a box of a definite size on every screen, and draws the controls and
  // the readings beside it itself. So these stages always take their desktop form, which fills its
  // box, without the panel they used to lay over the scene.
  const boxed = { scrollState, isMobile: false, actionsRef, hideMechanism: true, lang, reducedMotion };

  switch (scrollState.level) {
    case "meso":
      return (
        <MesoStage
          scrollState={scrollState}
          actionsRef={actionsRef}
          reducedMotion={reducedMotion}
          lang={lang}
          onMagnificationChange={onMagnificationChange}
        />
      );
    case "mlff":
      return (
        <MlffSchematicStage
          mobileSceneHeight={MOBILE_SCENE_HEIGHT[sceneKey]}
          sceneKey={sceneKey}
          lang={lang}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          actionsRef={actionsRef}
        />
      );
    case "allatom":
      return <AllAtomHybridStage {...boxed} activeTerm={allAtomActiveTerm ?? null} />;
    case "dft":
      return (
        <MolstarDftStage
          {...boxed}
          manualSnapshotIndex={dftManualSnapshotIndex}
          onStatusChange={onDftStatusChange}
          scfPlaying={dftScfPlaying}
          onScfIndexChange={onDftScfIndexChange}
          outputModeOverride={dftOutputModeOverride ?? null}
          sceneKey={sceneKey}
        />
      );
  }
}
