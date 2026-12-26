"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { ScrollState } from "../scrollState";
import { CHOREOGRAPHY } from "../levelData";
import { BASE_ZOOM_INDEX, MAX_ZOOM_INDEX } from "../multiscaleViewSchedule";
import { applyMolstarPlacement, computeScheduledPlacement } from "../multiscaleViewRuntime";
import { MULTISCALE_MOTION } from "../visualRules";
import { useMultiscaleCanvasColor } from "../useMultiscaleCanvasColor";
import {
  DftMechanism,
  DftMechanismDataProvider,
  type DftMechanismData,
  type DftOutputMode,
  type DftSceneKey,
} from "../overlays/DftMechanism";
import {
  CameraSnapshotLike,
  PluginLike,
  ResearchCameraActions,
  SLATE,
  applyResearchCanvasBackground,
  commitResearchLayers,
  layerBounds,
  mountResearchPlugin,
} from "./shared";
import { buildDftCameraMeta } from "./dftCameraMeta";
import { fetchBufferOrThrow, fetchJsonOrThrow } from "./dftFetch";
import { buildDftLayers } from "./dftLayers";
import { type DftScaffoldData, type DftStageData, centerDftData, centerFrontierData } from "./dftStageData";
import { scfFrameMs } from "./scfFrameMs";

export { scfFrameMs } from "./scfFrameMs";

function resolveDftSceneKey(sceneKey: string | undefined, step: number): DftSceneKey {
  if (sceneKey === "D4_scf" || sceneKey === "D6_outputs") {
    return sceneKey;
  }
  // The SCF loop is the first DFT page and the outputs the second; see CHOREOGRAPHY.dft.
  return step === 0 ? "D4_scf" : "D6_outputs";
}

export function MolstarDftStage({
  scrollState,
  isMobile,
  actionsRef,
  manualSnapshotIndex,
  sceneKey,
  reducedMotion: reducedMotionProp,
  lang = "en",
  hideMechanism = false,
  mobileSceneHeight,
  onStatusChange,
  onScfIndexChange,
  scfPlaying = true,
  outputModeOverride = null,
}: {
  scrollState: ScrollState;
  isMobile: boolean;
  actionsRef?: MutableRefObject<ResearchCameraActions | null>;
  manualSnapshotIndex?: number | null;
  /** What the scene is currently showing, for the caption under the camera controls. */
  onStatusChange?: (status: string) => void;
  /** Which SCF iteration is on screen, including the ones playback advanced to by itself. */
  onScfIndexChange?: (index: number) => void;
  /** Run the SCF sequence. False holds it wherever it is, including where the reader dropped it. */
  scfPlaying?: boolean;
  /** The surface the reader picked on the outputs page. Set, it is shown and the cycle stops. */
  outputModeOverride?: DftOutputMode | null;
  sceneKey?: string;
  reducedMotion?: boolean;
  lang?: string;
  hideMechanism?: boolean;
  mobileSceneHeight?: number;
}) {
  const canvasColor = useMultiscaleCanvasColor();
  const isKorean = lang === "ko";
  const prefersReducedMotion = useReducedMotion();
  const reducedMotion = reducedMotionProp ?? prefersReducedMotion;
  const configuredSceneKey = sceneKey ?? CHOREOGRAPHY.dft.steps[scrollState.step]?.sceneKey;
  const resolvedSceneKey = resolveDftSceneKey(configuredSceneKey, scrollState.step);

  const containerRef = useRef<HTMLDivElement>(null);
  const pluginRef = useRef<PluginLike | null>(null);
  const canvasColorRef = useRef(canvasColor);
  const dataRef = useRef<DftStageData | null>(null);
  const defaultSnapshotRef = useRef<CameraSnapshotLike | null>(null);
  const sceneKeyRef = useRef("");
  const [isReady, setIsReady] = useState(false);
  const [mountError, setMountError] = useState<string | null>(null);
  // Apart from mountError, because a failed frontier-orbital fetch only affects the orbital
  // scene; the density scene still draws and must not be covered.
  const [frontierError, setFrontierError] = useState<string | null>(null);
  const [activeSnapshotIndex, setActiveSnapshotIndex] = useState(0);
  const [outputMode, setOutputMode] = useState<DftOutputMode>("density");
  const [orbitalEnergies, setOrbitalEnergies] = useState<Pick<
    DftMechanismData,
    "homoEV" | "lumoEV"
  >>({});
  const [zoomIndex, setZoomIndex] = useState(BASE_ZOOM_INDEX);
  const [viewRevision, setViewRevision] = useState(0);
  const frontierRequestedRef = useRef(false);
  const rebuildSceneRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    canvasColorRef.current = canvasColor;
  }, [canvasColor]);

  const renderKey = `${resolvedSceneKey}-${
    resolvedSceneKey === "D4_scf"
      ? activeSnapshotIndex
      : outputMode
  }`;
  const [initialBuild] = useState<{
    resolvedSceneKey: DftSceneKey;
    renderKey: string;
    activeSnapshotIndex: number;
    outputMode: DftOutputMode;
  }>(() => ({
    resolvedSceneKey,
    renderKey,
    activeSnapshotIndex,
    outputMode,
  }));

  const paintedBoundsRef = useRef<{ center: [number, number, number]; radius: number } | null>(null);
  const framedSceneRef = useRef("");
  // Set by Fit and the zoom buttons for the camera effect below, which they reach through state.
  const keepRotationRef = useRef(false);

  const applyScheduledCamera = useCallback(
    (durationMs = 160, zoomLevel = zoomIndex, keepRotation = false) => {
      const plugin = pluginRef.current;
      const data = dataRef.current;
      if (!plugin || !data) return;
      const container = containerRef.current;
      const aspect = (container?.clientWidth ?? 1) / Math.max(1, container?.clientHeight ?? 1);
      const meta = buildDftCameraMeta(data, activeSnapshotIndex);
      // The asset's camera radius covers the atoms, and the SCF density isosurface reaches well
      // past them. Frame the layers that are actually painted, as the all-atom stage does.
      const placement = computeScheduledPlacement({
        level: "dft",
        step: scrollState.step,
        stepProgress: scrollState.stepProgress,
        stepCount: CHOREOGRAPHY.dft.steps.length,
        meta,
        points: meta.points,
        aspect,
        isMobile,
        zoomIndex: zoomLevel,
        boundsOverride: paintedBoundsRef.current ?? undefined,
      });
      // Fit and zoom keep the direction the reader has turned the molecule to and only re-frame
      // and re-scale; Reset is the one that also restores the scheduled direction.
      const current = keepRotation ? plugin.canvas3d?.camera.getSnapshot() : undefined;
      if (current) {
        const view = [0, 1, 2].map((axis) => current.position[axis] - current.target[axis]);
        const viewLength = Math.hypot(view[0], view[1], view[2]);
        const distance = Math.hypot(
          placement.position[0] - placement.target[0],
          placement.position[1] - placement.target[1],
          placement.position[2] - placement.target[2],
        );
        if (viewLength > 0) {
          applyMolstarPlacement(plugin, {
            ...placement,
            position: [0, 1, 2].map(
              (axis) => placement.target[axis] + (view[axis] / viewLength) * distance,
            ) as [number, number, number],
          }, durationMs);
          return;
        }
      }
      defaultSnapshotRef.current = applyMolstarPlacement(plugin, placement, durationMs);
    },
    [
      activeSnapshotIndex,
      isMobile,
      scrollState.step,
      scrollState.stepProgress,
      zoomIndex,
    ],
  );

  // Store latest camera function in a ref so the effect below doesn't re-fire
  // on every step/snapshot change, only on level entry, zoom, or manual reset.
  const applyScheduledCameraRef = useRef(applyScheduledCamera);
  applyScheduledCameraRef.current = applyScheduledCamera;

  const rebuildingRef = useRef(false);
  const pendingRebuildRef = useRef(false);

  const rebuildScene = useCallback(async () => {
    const plugin = pluginRef.current;
    const data = dataRef.current;
    if (!plugin || !data) return;
    if (rebuildingRef.current) {
      pendingRebuildRef.current = true;
      return;
    }
    rebuildingRef.current = true;
    try {
      // Save camera before rebuild. plugin.clear() + commit() triggers Molstar auto-fit
      // which shifts the view when density mesh geometry changes between iterations.
      const snapshot = plugin.canvas3d?.camera.getSnapshot();

      const layers = buildDftLayers(
        data,
        resolvedSceneKey,
        activeSnapshotIndex,
        outputMode,
      );
      // The SCF density grows as the field converges and the reader can scrub the iteration
      // slider either way, so frame the widest iteration rather than whichever one is on
      // screen. Framing the one on screen would either clip the converged density or make
      // the view breathe on every drag.
      paintedBoundsRef.current = layerBounds(
        resolvedSceneKey === "D4_scf"
          ? [
            ...layers,
            ...data.densityEvolution.snapshots.map((entry) => ({
              label: "scf extent",
              primitives: [{
                kind: "mesh" as const,
                vertices: entry.mesh.vertices,
                faces: entry.mesh.faces,
                color: SLATE,
              }],
            })),
          ]
          : layers,
      );
      await commitResearchLayers(plugin, layers);

      // Restore camera so iteration changes don't shift the view.
      if (snapshot) plugin.managers.camera.setSnapshot(snapshot, 0);
    } finally {
      rebuildingRef.current = false;
      if (pendingRebuildRef.current) {
        pendingRebuildRef.current = false;
        void rebuildSceneRef.current?.();
      }
    }
  }, [activeSnapshotIndex, outputMode, resolvedSceneKey]);

  useEffect(() => {
    rebuildSceneRef.current = rebuildScene;
  }, [rebuildScene]);

  useEffect(() => {
    keepRotationRef.current = false;
    setZoomIndex(BASE_ZOOM_INDEX);
    setViewRevision((value) => value + 1);
  }, [scrollState.level]);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;

    (async () => {
      if (!container || pluginRef.current) return;

      let mountedPlugin: PluginLike | null = null;
      try {
        setMountError(null);
        const { plugin, error } = await mountResearchPlugin({
          container,
          autoRotate: false,
          backgroundColor: canvasColorRef.current,
          actionsRef: undefined,
          defaultSnapshotRef,
        });
        if (!plugin) {
          setMountError(error);
          return;
        }
        mountedPlugin = plugin;
        const [molecule, densityEvolution, densityBuffer] = await Promise.all([
          fetchJsonOrThrow<DftScaffoldData>("/data/multiscale/dft/molecule.json", "DFT molecule.json"),
          fetchJsonOrThrow<Record<string, unknown>>("/data/multiscale/dft/density-evolution.json", "DFT density-evolution.json"),
          fetchBufferOrThrow("/data/multiscale/dft/density-evolution.bin", "DFT density-evolution.bin"),
        ]);
        if (cancelled) {
          plugin.dispose();
          return;
        }

        pluginRef.current = plugin;
        dataRef.current = centerDftData(molecule, densityEvolution, densityBuffer);

        // Deliberately left empty rather than set to initialBuild.renderKey. Marking the scene
        // as already drawn makes the effect below return early, so `rebuildScene` never runs on
        // mount and `paintedBoundsRef` stays null: the camera then frames the atom subset alone
        // and the density surface, which reaches past it, runs off the canvas.
        sceneKeyRef.current = "";
        await commitResearchLayers(
          plugin,
          buildDftLayers(
            dataRef.current,
            initialBuild.resolvedSceneKey,
            initialBuild.activeSnapshotIndex,
            initialBuild.outputMode,
          ),
        );
        if (!cancelled) setIsReady(true);
      } catch (error) {
        setMountError(error instanceof Error ? error.message : "Failed to initialize the Mol* viewer.");
        mountedPlugin?.dispose();
      }
    })();

    return () => {
      cancelled = true;
      if (actionsRef) actionsRef.current = null;
      const plugin = pluginRef.current;
      pluginRef.current = null;
      plugin?.dispose();
      container?.replaceChildren();
    };
  }, [actionsRef, initialBuild]);

  useEffect(() => {
    const plugin = pluginRef.current;
    if (!plugin || !isReady) return;
    void applyResearchCanvasBackground(plugin, canvasColor);
  }, [canvasColor, isReady]);

  useEffect(() => {
    const data = dataRef.current;
    if (!data) return;

    if (resolvedSceneKey !== "D4_scf") {
      setActiveSnapshotIndex(0);
      return;
    }

    // Where the reader last dropped the slider. Playback carries on from here rather than
    // restarting, so this only has to fire when the number itself changes.
    if (manualSnapshotIndex !== null && manualSnapshotIndex !== undefined) {
      setActiveSnapshotIndex(
        Math.max(0, Math.min(manualSnapshotIndex, data.densityEvolution.snapshots.length - 1)),
      );
      return;
    }

    setActiveSnapshotIndex(
      reducedMotion ? Math.max(0, data.densityEvolution.snapshots.length - 1) : 0,
    );
  }, [isReady, manualSnapshotIndex, reducedMotion, resolvedSceneKey]);

  useEffect(() => {
    const snapshots = dataRef.current?.densityEvolution.snapshots ?? [];
    if (
      resolvedSceneKey !== "D4_scf" ||
      !scfPlaying ||
      reducedMotion ||
      !isReady ||
      snapshots.length === 0
    ) {
      return;
    }

    const isFinalSnapshot = activeSnapshotIndex >= snapshots.length - 1;
    const timeout = window.setTimeout(
      () => {
        setActiveSnapshotIndex((current) =>
          current >= snapshots.length - 1 ? 0 : current + 1,
        );
      },
      isFinalSnapshot
        ? MULTISCALE_MOTION.finalStateHoldMs
        : scfFrameMs(activeSnapshotIndex, snapshots.length),
    );
    return () => window.clearTimeout(timeout);
  }, [
    activeSnapshotIndex,
    isReady,
    scfPlaying,
    reducedMotion,
    resolvedSceneKey,
  ]);

  // The slider outside this component shows where the sequence is, so it has to hear every step
  // the sequence takes on its own, not only the ones the reader asked for.
  useEffect(() => {
    if (resolvedSceneKey === "D4_scf") onScfIndexChange?.(activeSnapshotIndex);
  }, [activeSnapshotIndex, onScfIndexChange, resolvedSceneKey]);

  useEffect(() => {
    setOutputMode("density");
  }, [resolvedSceneKey]);

  // After the reset above, so a pick survives the scene key settling.
  useEffect(() => {
    if (outputModeOverride && resolvedSceneKey === "D6_outputs") setOutputMode(outputModeOverride);
  }, [outputModeOverride, resolvedSceneKey]);

  // Cycle output surfaces when the explanatory panel is hidden, until the reader picks one.
  useEffect(() => {
    if (!hideMechanism || reducedMotion || outputModeOverride) return;
    if (resolvedSceneKey !== "D6_outputs" || !isReady) return;
    const modes: DftOutputMode[] = ["density", "homo", "lumo"];
    let index = 0;
    const id = window.setInterval(() => {
      index = (index + 1) % modes.length;
      setOutputMode(modes[index]);
    }, MULTISCALE_MOTION.outputCycleMs);
    return () => window.clearInterval(id);
  }, [hideMechanism, outputModeOverride, reducedMotion, resolvedSceneKey, isReady]);

  useEffect(() => {
    const plugin = pluginRef.current;
    if (!plugin || !isReady) return;
    if (sceneKeyRef.current === renderKey) return;
    sceneKeyRef.current = renderKey;
    // Re-frame when the scene itself changes, because the camera effect below only fires on
    // level entry and zoom. Scene key, not render key: the render key also changes on every
    // SCF iteration, and re-framing there would make the view breathe under the slider.
    void rebuildScene().then(() => {
      if (framedSceneRef.current === resolvedSceneKey) return;
      framedSceneRef.current = resolvedSceneKey;
      applyScheduledCameraRef.current(0);
    });
  }, [isReady, rebuildScene, renderKey, resolvedSceneKey]);

  useEffect(() => {
    const data = dataRef.current;
    const needsFrontierOrbitals = resolvedSceneKey === "D6_outputs";
    if (!isReady || !needsFrontierOrbitals || !data || data.frontier || frontierRequestedRef.current) return;

    frontierRequestedRef.current = true;
    void Promise.all([
      fetchJsonOrThrow<Record<string, unknown>>("/data/multiscale/dft/frontier-orbitals.json", "DFT frontier-orbitals.json"),
      fetchBufferOrThrow("/data/multiscale/dft/frontier-orbitals.bin", "DFT frontier-orbitals.bin"),
    ])
      .then(([raw, buffer]) => {
        if (!dataRef.current) return;
        const frontier = centerFrontierData(raw, buffer, dataRef.current.center);
        dataRef.current = { ...dataRef.current, frontier };
        setOrbitalEnergies({
          homoEV: frontier.orbitalEnergies.homoEV,
          lumoEV: frontier.orbitalEnergies.lumoEV,
        });
        setFrontierError(null);
        sceneKeyRef.current = "";
        void rebuildSceneRef.current?.();
      })
      .catch((error) => {
        frontierRequestedRef.current = false;
        setFrontierError(error instanceof Error ? error.message : "Failed to load frontier orbital data.");
      });
  }, [isReady, resolvedSceneKey]);

  useEffect(() => {
    if (!isReady) return;
    const keepRotation = keepRotationRef.current;
    keepRotationRef.current = false;
    applyScheduledCameraRef.current(150, undefined, keepRotation);
  }, [isReady, viewRevision, zoomIndex]);

  useEffect(() => {
    if (!actionsRef) return;
    const keepRotation = () => {
      keepRotationRef.current = true;
    };
    actionsRef.current = {
      zoomIn: () => {
        keepRotation();
        setZoomIndex((current) => Math.max(0, current - 1));
      },
      zoomOut: () => {
        keepRotation();
        setZoomIndex((current) => Math.min(MAX_ZOOM_INDEX, current + 1));
      },
      fit: () => {
        keepRotation();
        setZoomIndex(BASE_ZOOM_INDEX);
        setViewRevision((value) => value + 1);
      },
      reset: () => {
        keepRotationRef.current = false;
        setZoomIndex(BASE_ZOOM_INDEX);
        setViewRevision((value) => value + 1);
      },
    };

    return () => {
      actionsRef.current = null;
    };
  }, [actionsRef]);

  // The SCF page names the update it is on, in the slider's and the chart's word, out of how
  // many; the outputs page names which field is drawn, because the surface alone does not say
  // whether it is the density or a frontier orbital.
  useEffect(() => {
    if (resolvedSceneKey === "D4_scf") {
      const snapshots = dataRef.current?.densityEvolution.snapshots ?? [];
      const snapshotLabel = snapshots[activeSnapshotIndex]?.label ?? "";
      onStatusChange?.(
        snapshotLabel
          ? `${snapshotLabel.replace("Iter ", isKorean ? "밀도 " : "Update ")} / ${snapshots.length}`
          : "",
      );
      return;
    }
    onStatusChange?.(
      outputMode === "homo" ? "HOMO"
        : outputMode === "lumo" ? "LUMO"
        : isKorean ? "전자 밀도" : "Electron density",
    );
  }, [activeSnapshotIndex, isKorean, isReady, onStatusChange, outputMode, resolvedSceneKey]);

  const mechanismData = useMemo<DftMechanismData>(
    () => ({
      ...orbitalEnergies,
      outputMode,
      onOutputModeChange: setOutputMode,
      scfSnapshot: { index: activeSnapshotIndex },
    }),
    [activeSnapshotIndex, orbitalEnergies, outputMode],
  );
  const separateMobileMechanism = isMobile;
  const viewError = mountError ?? (resolvedSceneKey === "D6_outputs" ? frontierError : null);

  return (
    <div
      className={`multiscale-molstar relative w-full ${
        separateMobileMechanism ? "flex flex-col" : "h-full overflow-hidden"
      }`}
      style={{ backgroundColor: canvasColor }}
      data-testid="multiscale-render-surface"
    >
      {!isReady && <div className="absolute inset-0" style={{ backgroundColor: canvasColor }} />}
      <div
        ref={containerRef}
        className={separateMobileMechanism ? "relative min-h-0 w-full" : "relative h-full w-full"}
        style={separateMobileMechanism ? { height: mobileSceneHeight } : undefined}
      />
      {isReady && !viewError && !hideMechanism ? (
        separateMobileMechanism ? (
          <div className="relative w-full flex-shrink-0 border-t border-border bg-surface-sunken">
            <DftMechanismDataProvider value={mechanismData}>
              <DftMechanism
                sceneKey={resolvedSceneKey}
                lang={lang}
                reducedMotion={reducedMotion}
                isMobile
              />
            </DftMechanismDataProvider>
          </div>
        ) : (
          <DftMechanismDataProvider value={mechanismData}>
            <DftMechanism
              sceneKey={resolvedSceneKey}
              lang={lang}
              reducedMotion={reducedMotion}
              isMobile={false}
            />
          </DftMechanismDataProvider>
        )
      ) : null}
      {!isReady && !viewError && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 text-center"
          role="status"
          aria-live="polite"
          data-testid="multiscale-dft-loading"
        >
          <div className="border border-border bg-surface-raised/95 px-5 py-4">
            <p className="type-mono-meta text-xs text-foreground">
              {isKorean ? "분자 구조와 전자 밀도 불러오는 중" : "Loading the molecule and its electron density"}
            </p>
          </div>
        </div>
      )}
      {viewError && (
        <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-muted-foreground">
          <div className="max-w-md border border-border bg-surface-raised/95 px-6 py-5">
            <p className="font-semibold text-foreground">
              {/* Only the orbital file failing leaves the molecule drawn behind this card. */}
              {mountError
                ? isKorean ? "3D 그림을 불러올 수 없습니다." : "3D view unavailable."
                : isKorean ? "오비탈 표면을 불러올 수 없습니다." : "Orbital surfaces unavailable."}
            </p>
            <p className="mt-2 leading-6 text-muted-foreground">
              {/* Not "and chart": on a phone the SCF chart is drawn in the band this card replaces. */}
              {isKorean
                ? "설명은 계속 볼 수 있습니다. 그림은 아래 버튼으로 다시 불러올 수 있습니다."
                : "You can still read the explanation. Use the button below to load the 3D view again."}
            </p>
            <button
              type="button"
              className="type-mono-meta mt-4 border border-border-strong px-3 py-2 text-xs text-foreground transition-colors hover:bg-muted"
              onClick={() => window.location.reload()}
            >
              {isKorean ? "3D 그림 다시 불러오기" : "Reload 3D view"}
            </button>
            <p className="sr-only">{viewError}</p>
          </div>
        </div>
      )}
    </div>
  );
}
