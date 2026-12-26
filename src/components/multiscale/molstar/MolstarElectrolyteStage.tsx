"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { withBasePath } from "@/lib/basePath";
import { ELECTROLYTE_JSON_PATH, type ElectrolyteTopology } from "../allatom/electrolyteData";
import {
  CONTEXT_CUTOFF,
  SUBJECT_FILL,
  cellEdgeRadius,
  cellFill,
  makeCameraSnapshot,
  solveCamera,
} from "./electrolyteCamera";
import { closeLayers, wideLayers } from "./electrolyteLayers";
import { decodeKeyframes, interpolateFrame } from "./electrolyteTrajectory";
import { type Prepared, prepare } from "./prepareElectrolyte";
import {
  type CameraSnapshotLike,
  type PluginLike,
  type ResearchCameraActions,
  applyResearchCanvasBackground,
  commitResearchLayers,
  mountResearchPlugin,
} from "./shared";

/**
 * 1 M LiPF6 in EC:EMC, from the ByteFF-Pol run: 10,094 atoms, 853 molecules, NPT at 298 K.
 *
 * Two readings of the same box. Close, the camera sits on one Li+ and the molecules within a
 * cutoff of it. Wide, it pulls back to the whole periodic cell with every atom in it, because
 * the size of the box is the argument this level is making.
 */
export function MolstarElectrolyteStage({
  step,
  reducedMotion = false,
  canvasColor,
  actionsRef,
  lang = "en",
}: {
  step: number;
  reducedMotion?: boolean;
  canvasColor: string;
  lang?: string;
  /** Where the instrument's zoom, fit and reset are bound. Handed to the plugin rather than
   *  translated into a scene-level zoom index: the camera is the thing being moved, and the
   *  shared binding already scales the snapshot the same way the DFT tier does. */
  actionsRef?: MutableRefObject<ResearchCameraActions | null>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pluginRef = useRef<PluginLike | null>(null);
  const dataRef = useRef<{
    topology: ElectrolyteTopology;
    keyframes: Float32Array[];
    scratch: Float32Array;
    prepared: Prepared;
  } | null>(null);
  const defaultSnapshotRef = useRef<CameraSnapshotLike | null>(null);
  const solveRef = useRef<
    ({ key: string; cutoffNm: number; edgeRadiusNm: number } & ReturnType<typeof solveCamera>) | null>(null);
  const canvasColorRef = useRef(canvasColor);
  const drawRef = useRef<((elapsed: number) => Promise<void>) | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wide = step === 1;

  useEffect(() => { canvasColorRef.current = canvasColor; }, [canvasColor]);
  useEffect(() => {
    if (pluginRef.current) applyResearchCanvasBackground(pluginRef.current, canvasColor);
  }, [canvasColor]);

  /** Draw the configuration the trajectory is at `elapsed` seconds into its loop. */
  const draw = useCallback(async (elapsed: number) => {
    const plugin = pluginRef.current;
    const data = dataRef.current;
    if (!plugin || !data) return;

    const camera = plugin.canvas3d?.camera.getSnapshot() as (CameraSnapshotLike & { fov?: number }) | undefined;
    if (!camera) return;
    const halfFov = (camera.fov ?? Math.PI / 4) / 2;
    const viewport = containerRef.current?.getBoundingClientRect();
    // A stage that has not been laid out yet is solved as a square until it reports a size.
    const { width, height } = viewport && viewport.width > 0 && viewport.height > 0
      ? viewport : { width: 500, height: 500 };

    const { topology, prepared, scratch: frame } = data;
    const position = interpolateFrame(data.keyframes, elapsed, frame);

    // Both views hold their camera still: the cell's is measured on every atom, the close-up's
    // on its subject across every frame. Neither depends on which configuration is drawn, so
    // the solve runs once per viewport.
    const key = `${wide}:${width.toFixed(1)}x${height.toFixed(1)}`;
    const reframed = solveRef.current?.key !== key;
    if (reframed) {
      const aspect = width / height;
      const solved = wide
        ? solveCamera(prepared.cellPacked, prepared.cornersPacked, cellFill(width, height), halfFov, aspect)
        : solveCamera(prepared.subjectPacked, prepared.subjectPacked, SUBJECT_FILL, halfFov, aspect);
      solveRef.current = { key, ...solved,
        cutoffNm: solved.halfHeightNm * Math.hypot(1, aspect) * CONTEXT_CUTOFF,
        edgeRadiusNm: cellEdgeRadius(solved, topology.boxNm[2] / 2, halfFov, height) };
    }
    const solved = solveRef.current!;

    await commitResearchLayers(plugin, wide
      ? wideLayers(topology, prepared, frame, Math.round(position), solved.edgeRadiusNm)
      : closeLayers(topology, prepared, frame, solved.cutoffNm));

    const snapshot = makeCameraSnapshot(
      camera, wide ? prepared.cellCenter : prepared.subjectCenter, solved);
    defaultSnapshotRef.current = snapshot;
    // Only when the framing itself changed. Written on every animation frame, the camera
    // overwrites the reader's drags and zooms as fast as the scene can be committed.
    if (reframed) plugin.managers.camera.setSnapshot(snapshot, 0);
  }, [wide]);

  // Declared before the mount effect below so the ref is populated by the time that effect's
  // async body reaches it.
  useEffect(() => { drawRef.current = draw; }, [draw]);

  useEffect(() => {
    let cancelled = false;
    let mounted: PluginLike | null = null;
    void (async () => {
      const container = containerRef.current;
      if (!container || pluginRef.current) return;
      try {
        const [topologyResponse, framesResponse] = await Promise.all([
          fetch(withBasePath(ELECTROLYTE_JSON_PATH)),
          fetch(withBasePath("/data/multiscale/allatom/electrolyte-frames.bin")),
        ]);
        const topology = (await topologyResponse.json()) as ElectrolyteTopology;
        const keyframes = decodeKeyframes(topology, await framesResponse.arrayBuffer());
        if (cancelled) return;
        dataRef.current = { topology, keyframes, scratch: new Float32Array(topology.atomCount * 3),
                            prepared: prepare(topology, keyframes) };

        const result = await mountResearchPlugin({
          container, autoRotate: false, backgroundColor: canvasColorRef.current,
          defaultSnapshotRef, actionsRef, cinematic: true,
        });
        if (!result.plugin) { setError(result.error); return; }
        mounted = result.plugin;
        pluginRef.current = result.plugin;
        if (cancelled) return;
        await drawRef.current?.(0);
        setReady(true);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "electrolyte scene failed to load");
      }
    })();
    return () => { cancelled = true; mounted?.dispose(); pluginRef.current = null; setReady(false); };
    // Mount once. With `draw` in the deps a step change, which only moves the camera, would tear
    // the scene down, re-create the WebGL context, fetch the 6 MB trajectory again and re-run
    // prepare(). `drawRef` carries the current closure instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (ready) void draw(0); }, [draw, ready, step]);

  useEffect(() => {
    if (!ready || reducedMotion) return;
    let stopped = false;
    let timer = 0;
    const started = performance.now();
    const tick = async () => {
      await draw((performance.now() - started) / 1000);
      if (!stopped) timer = window.setTimeout(tick, 0);
    };
    timer = window.setTimeout(tick, 0);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [draw, ready, reducedMotion]);

  return (
    <div ref={containerRef} className="relative h-full w-full">
      {error ? (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-muted-foreground">
          {lang === "ko" ? "3D 그림을 불러오지 못했습니다. 페이지를 새로 고쳐 주세요." : "The 3D view could not load. Reload the page to try again."}
        </p>
      ) : null}
    </div>
  );
}
