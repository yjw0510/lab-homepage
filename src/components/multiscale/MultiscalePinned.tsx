"use client";

import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { withBasePath } from "@/lib/basePath";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useMounted } from "@/hooks/useMounted";
import { VisualStage, type ResearchCameraActions } from "./VisualStage";
import { RightRail } from "./RightRail";
import { MobileStatusRow } from "./MobileStatusRow";
import { MobileViewerToolbar } from "./MobileViewerToolbar";
import { CameraControls } from "./CameraControls";
import { magnificationAfter, type CameraAction } from "./cameraZoom";
import { DftScfSlider } from "./DftScfSlider";
import { SceneDeck } from "./SceneDeck";
import { SceneHeader } from "./SceneHeader";
import { SceneLegend } from "./SceneLegend";
import { SceneTools } from "./SceneTools";
import { getScrollState, globalStepFromLevel, LEVELS, TOTAL_STEPS, type ScrollState } from "./scrollState";
import { CHOREOGRAPHY } from "./levelData";
import { getInteractionHint, localized, parseInitialStep, STEP_HOLD_PROGRESS } from "./pinnedStep";
import { parseScfSnapshots } from "./scfSnapshots";
import { parseScfConvergence, type ScfConvergenceData, type ScfSnapshotMeta } from "./dft/scfData";
import { MOBILE_STAGE_HEIGHT, MULTISCALE_FRAME } from "./visualRules";
import type { AllAtomForceFieldTerm } from "./allatom/allAtomPagePolicy";
import type { DftOutputMode } from "./overlays/DftMechanism";

declare global {
  interface Window {
    __multiscaleDebug?: {
      jumpToScene: (
        level: ScrollState["level"],
        step: number,
        stepProgress?: number,
        manualSnapshotIndex?: number | null,
      ) => void;
      clearOverride: () => void;
      fit: () => void;
      reset: () => void;
      zoomIn: () => void;
      zoomOut: () => void;
      getState: () => ScrollState;
      getMetrics: () => Record<string, unknown> | null;
    };
  }
}

export function MultiscalePinned({
  lang,
}: {
  lang: string;
}) {
  const mounted = useMounted();
  const reducedMotion = useReducedMotion();
  const isTablet = useMediaQuery("(min-width: 900px)");
  const isMobile = !isTablet;

  const searchParams = useSearchParams();
  const [currentStep, setCurrentStep] = useState(() => parseInitialStep(searchParams.get("step")));
  const [animatedProgress, setAnimatedProgress] = useState(STEP_HOLD_PROGRESS);

  const cameraActionsRef = useRef<ResearchCameraActions | null>(null);
  const [dftSnapshots, setDftSnapshots] = useState<ScfSnapshotMeta[]>([]);
  const [dftStatus, setDftStatus] = useState<string>("");
  // The reader's pick on the outputs page. Until there is one the stage cycles the three surfaces.
  const [dftOutputOverride, setDftOutputOverride] = useState<DftOutputMode | null>(null);
  // First snapshot whose energy change is below the run's own stopping threshold.
  const [scfConvergedFrom, setScfConvergedFrom] = useState(0);
  const [scfConvergence, setScfConvergence] = useState<ScfConvergenceData | null>(null);
  const [manualScfIndex, setManualScfIndex] = useState<number | null>(null);
  // Where the SCF sequence actually is. The stage owns the sequence, so the slider has to be told
  // rather than derive it.
  const [scfIndex, setScfIndex] = useState(0);
  const [scfPlaying, setScfPlaying] = useState(true);
  // Keep the scrub target following playback while it runs. Left behind at the last scrubbed
  // value, picking that same index again would set an unchanged number, which does not re-run the
  // stage's effect, and the slider would snap back to wherever playback had reached.
  const reportScfIndex = useCallback((index: number) => {
    setScfIndex(index);
    setManualScfIndex((current) => (current === null ? null : index));
  }, []);
  const [allAtomHoveredTerm, setAllAtomHoveredTerm] = useState<AllAtomForceFieldTerm | null>(null);
  const [allAtomLockedTerm, setAllAtomLockedTerm] = useState<AllAtomForceFieldTerm | null>(null);
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  // The scene's size against its size at rest, kept with the view it was set in.
  const [zoom, setZoom] = useState({ scope: "", value: 1 });
  const reportMesoZoom = useCallback((value: number) => {
    // The camera reports every frame it moves; the reading changes by whole percents.
    setZoom((current) =>
      current.scope === "meso" && Math.round(current.value * 100) === Math.round(value * 100)
        ? current
        : { scope: "meso", value });
  }, []);
  const shellRef = useRef<HTMLDivElement>(null);

  const scrollState = useMemo(
    () => getScrollState((currentStep + Math.min(animatedProgress, 0.999)) / TOTAL_STEPS),
    [currentStep, animatedProgress],
  );

  useEffect(() => {
    const url = new URL(window.location.href);
    if (currentStep === 0) {
      url.searchParams.delete("step");
    } else {
      url.searchParams.set("step", String(currentStep));
    }
    window.history.replaceState(null, "", url.toString());
  }, [currentStep]);

  const goToStep = useCallback((step: number, stepProgress = STEP_HOLD_PROGRESS) => {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, step));
    setCurrentStep(clamped);
    setAnimatedProgress(Math.max(0, Math.min(0.999, stepProgress)));
    setManualScfIndex(null);
    setScfPlaying(true);
    setAllAtomHoveredTerm(null);
    setAllAtomLockedTerm(null);
    setDftOutputOverride(null);
  }, []);

  const goNext = useCallback(() => goToStep(currentStep + 1), [currentStep, goToStep]);
  const goPrev = useCallback(() => goToStep(currentStep - 1), [currentStep, goToStep]);

  const goToLevel = useCallback(
    (levelIndex: number) => goToStep(globalStepFromLevel(levelIndex, 0)),
    [goToStep],
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input, textarea, select, button, a, [contenteditable='true'], [data-rail-scroll]")
      ) return;
      // The stand-down covers the rail because the prose scrolls inside it. Without it ArrowDown
      // there would change the step and the rest of the text could not be reached by keyboard.
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Home") {
        e.preventDefault();
        goToStep(0);
      } else if (e.key === "End") {
        e.preventDefault();
        goToStep(TOTAL_STEPS - 1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [goNext, goPrev, goToStep]);

  useEffect(() => {
    window.__multiscaleDebug = {
      jumpToScene: (levelId, step, stepProgress = 0.5, manualSnapshotIndex = null) => {
        const config = LEVELS.find((entry) => entry.id === levelId);
        if (!config) return;
        const clampedStep = Math.max(0, Math.min(step, config.steps - 1));
        const levelIndex = LEVELS.findIndex((entry) => entry.id === levelId);
        goToStep(globalStepFromLevel(levelIndex, clampedStep), stepProgress);
        setManualScfIndex(manualSnapshotIndex);
        setScfPlaying(manualSnapshotIndex === null);
      },
      clearOverride: () => {
        setManualScfIndex(null);
        setScfPlaying(true);
      },
      fit: () => cameraActionsRef.current?.fit(),
      reset: () => cameraActionsRef.current?.reset(),
      zoomIn: () => cameraActionsRef.current?.zoomIn(),
      zoomOut: () => cameraActionsRef.current?.zoomOut(),
      getState: () => scrollState,
      getMetrics: () => cameraActionsRef.current?.getMetrics?.() ?? null,
    };

    return () => {
      delete window.__multiscaleDebug;
    };
  }, [scrollState, goToStep]);

  useEffect(() => {
    fetch(withBasePath("/data/multiscale/dft/scf.json"))
      .then((response) => response.json())
      .then((response) => {
        const parsed = parseScfSnapshots(response);
        if (!parsed) return;
        setScfConvergedFrom(parsed.convergedFrom);
        setScfConvergence(parseScfConvergence(response));
        setDftSnapshots(parsed.snapshots);
      })
      .catch(() => {});
  }, []);

  const level = LEVELS[scrollState.levelIndex];
  const choreography = CHOREOGRAPHY[scrollState.level];
  const stepConfig = choreography.steps[scrollState.step];
  const isAllAtomForceFieldStep = stepConfig.sceneKey === "A3_forcefield";
  const isDftScfStep = stepConfig.sceneKey === "D4_scf";
  const scfThreshold = isDftScfStep ? scfConvergence?.threshold : undefined;
  const hasScfUpdates = isDftScfStep && dftSnapshots.length > 1;
  // The stage reports which surface is drawn, including the ones its own cycle moved to.
  const dftOutputMode: DftOutputMode = dftStatus === "HOMO" ? "homo" : dftStatus === "LUMO" ? "lumo" : "density";
  const activeAllAtomTerm = isAllAtomForceFieldStep ? (allAtomLockedTerm ?? allAtomHoveredTerm) : null;

  // The DFT and meso stages keep their zoom between their two steps. The all-atom one frames each
  // step afresh, and a new level mounts a new stage at rest.
  const zoomScope = scrollState.level === "allatom" ? stepConfig.sceneKey : scrollState.level;
  const magnification = zoom.scope === zoomScope ? zoom.value : 1;
  const runCameraAction = (action: CameraAction) => {
    cameraActionsRef.current?.[action]();
    // The meso stage reports its camera itself.
    if (scrollState.level !== "meso") {
      setZoom({ scope: zoomScope, value: magnificationAfter(scrollState.level, magnification, action) });
    }
  };

  if (!mounted) {
    return <div className="min-h-screen bg-background" />;
  }

  const stage = (
    <VisualStage
      scrollState={scrollState}
      isMobile={isMobile}
      actionsRef={cameraActionsRef}
      dftManualSnapshotIndex={isDftScfStep ? manualScfIndex : null}
      onDftStatusChange={setDftStatus}
      dftScfPlaying={scfPlaying}
      onDftScfIndexChange={reportScfIndex}
      dftOutputModeOverride={dftOutputOverride}
      allAtomActiveTerm={activeAllAtomTerm}
      lang={lang}
      sceneKey={stepConfig.sceneKey}
      reducedMotion={reducedMotion}
      onMagnificationChange={reportMesoZoom}
    />
  );
  // The MLFF pages are drawings: nothing to key and no camera, so the row says what they show.
  const isDrawing = scrollState.level === "mlff";
  const legend = isDrawing ? (
    <p className="break-keep text-sm font-medium leading-5 text-muted-foreground">
      {localized(stepConfig.systemCaption, lang)}
    </p>
  ) : (
    <SceneLegend
      scrollState={scrollState}
      lang={lang}
      dftOutputMode={dftOutputMode}
      className="min-w-0 max-w-[26.25rem] flex-1"
    />
  );
  const camera = isDrawing ? null : (
    <CameraControls level={scrollState.level} lang={lang} magnification={magnification} onAction={runCameraAction} />
  );
  const deck = (
    <SceneDeck
      level={level}
      config={stepConfig}
      lang={lang}
      scfStrip={
        hasScfUpdates ? (
          <DftScfSlider
            snapshots={dftSnapshots}
            value={scfIndex}
            convergedFrom={scfConvergedFrom}
            convergence={scfConvergence}
            lang={lang}
            onChange={(nextIndex) => { setManualScfIndex(nextIndex); setScfPlaying(false); }}
            playing={scfPlaying && !reducedMotion}
            onTogglePlay={reducedMotion ? undefined : () => setScfPlaying((playing) => !playing)}
            isMobile={isMobile}
          />
        ) : null
      }
      dftOutputMode={dftOutputMode}
      onDftOutputModeChange={setDftOutputOverride}
      activeTerm={activeAllAtomTerm ?? "Ubond"}
      onTermChange={setAllAtomLockedTerm}
    />
  );
  const rail = (
    <RightRail
      scrollState={scrollState}
      level={level}
      stepConfig={stepConfig}
      activeStep={currentStep}
      equationKey={stepConfig.equationKey ?? choreography.equationKey}
      lang={lang}
      isMobile={isMobile}
      scfThreshold={scfThreshold}
      // On a phone the pager follows the text, so the next step would open at its end.
      onNext={isMobile ? () => { goNext(); shellRef.current?.scrollIntoView(); } : goNext}
      onPrev={isMobile ? () => { goPrev(); shellRef.current?.scrollIntoView(); } : goPrev}
      onLevelSwitch={goToLevel}
      onStepSelect={goToStep}
      allAtomActiveTerm={activeAllAtomTerm}
      allAtomSelectedTerm={allAtomLockedTerm}
      onAllAtomTermHover={setAllAtomHoveredTerm}
      onAllAtomTermLeave={() => setAllAtomHoveredTerm(null)}
      onAllAtomTermToggle={(term) => {
        setAllAtomLockedTerm((current) => (current === term ? null : term));
      }}
      interactionHint={getInteractionHint(stepConfig.sceneKey, lang)}
    />
  );

  if (isMobile) {
    return (
      <div
        ref={shellRef}
        className="scroll-mt-[calc(4rem+1px)] bg-background text-foreground"
        data-testid="multiscale-stage-shell"
      >
        <MobileStatusRow
          activeStep={currentStep}
          lang={lang}
          onNext={goNext}
          onPrev={goPrev}
          onLevelSwitch={goToLevel}
          onStepSelect={goToStep}
          scfCount={hasScfUpdates ? `${dftSnapshots[scfIndex]?.iteration} / ${dftSnapshots.length}` : null}
          onChipTap={() => {
            document
              .getElementById("multiscale-scf-control")
              ?.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
          }}
        />
        <div
          className="relative"
          style={isDrawing ? undefined : { height: MOBILE_STAGE_HEIGHT }}
          data-testid="multiscale-visual-panel"
        >
          {stage}
        </div>
        {isDrawing ? (
          <div className="flex min-h-16 items-center border-t border-border px-4 py-2">{legend}</div>
        ) : (
          <MobileViewerToolbar
            lang={lang}
            legend={legend}
            isOpen={cameraMenuOpen}
            onToggle={() => setCameraMenuOpen((v) => !v)}
          >
            {camera}
          </MobileViewerToolbar>
        )}
        {deck}
        {rail}
      </div>
    );
  }

  return (
    // The frame stops growing at 2880 by 1440px, so on a larger screen it stands in the middle.
    <div className="flex min-h-[calc(100dvh-4rem-1px)] items-center justify-center bg-background text-foreground">
      <div className={`multiscale-hires-frame ${MULTISCALE_FRAME}`} data-testid="multiscale-stage-shell">
        <div className="row-span-4 grid min-w-0 grid-rows-subgrid">
          <SceneHeader activeStep={currentStep} lang={lang} />
          <SceneTools legend={legend} camera={camera} />
          <div className="relative min-w-0 bg-surface-sunken" data-testid="multiscale-visual-panel">
            {/* Out of the flow, so a canvas never sets the height of the row it fills. The MLFF
                drawings stay in it: the row grows to what they need. */}
            <div className={isDrawing ? "h-full" : "absolute inset-0"}>{stage}</div>
          </div>
          {deck}
        </div>
        <div className="row-span-4 grid min-w-0 grid-rows-subgrid" data-testid="multiscale-right-rail-panel">
          {rail}
        </div>
      </div>
    </div>
  );
}
