"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { cachedJson } from "./dna/assetCache";
import type { CollectiveBounds } from "./dna/collectiveBounds";
import type { ScrollState } from "./scrollState";
import type { ResearchCameraActions } from "./molstar/shared";
import { CHOREOGRAPHY } from "./levelData";
import { BASE_ZOOM_INDEX, MAX_ZOOM_INDEX } from "./multiscaleViewSchedule";
import {
  applyThreePlacement,
  computeScheduledPlacement,
  type SubsetAwareData,
} from "./multiscaleViewRuntime";

interface MesoScheduleData extends SubsetAwareData {
  points: number[][];
}

interface MesoScheduleSource {
  beadPositions: number[][];
  anchors?: Record<string, number[]>;
  subsets?: Record<string, { indices: number[] }>;
}

/**
 * What the mapping page frames: its own teaching chain, which is centred at the origin and is not
 * in the manifest's melt coordinates. Both numbers were measured on the painted canvas. At radius
 * 5.6 the whole chain stays inside the frame; at 5.2 its last base pair met the edge. The centre
 * is the middle of the painted chain: 0.2 up, and 0.5 along screen-right, which from this camera's
 * azimuth of 28 degrees is (cos 28, 0, -sin 28).
 */
const MESO_MORPH_RADIUS = 5.6;
const MESO_MORPH_CENTER: [number, number, number] = [0.44, 0.2, -0.23];

/**
 * The collective page is framed on what it paints: the unwrapped, recentred first frame that
 * Page6Settle draws and reports. The manifest's camera positions are the wrapped +-12.3 nm box,
 * while the drawn chains are unwrapped into a cloud about 70 nm across.
 *
 * The schedule's 1.85 padding for this step belongs to those wrapped bounds; against the real ones
 * it would frame the cloud at about 60% of the canvas. This padding goes with the measured bounds
 * and is passed as the scene's own camera metadata, which the placement reads first.
 */
const MESO_COLLECTIVE_PADDING = 1.1;

function normalizeMesoScheduleData(source: MesoScheduleSource): MesoScheduleData {
  if (!Array.isArray(source.beadPositions) || source.beadPositions.length === 0) {
    return { points: [] };
  }
  return {
    points: source.beadPositions,
    subsets: source.subsets,
    anchors: source.anchors,
  };
}

export function MesoStageCamera({
  scrollState,
  actionsRef,
  collectiveBounds,
  onMagnificationChange,
}: {
  scrollState: ScrollState;
  actionsRef?: MutableRefObject<ResearchCameraActions | null>;
  collectiveBounds: CollectiveBounds | null;
  /** The scene's size against its size at rest, whether a button or the wheel changed it. */
  onMagnificationChange?: (magnification: number) => void;
}) {
  const { camera, size } = useThree();
  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const restDistanceRef = useRef<number | null>(null);
  const [scheduleData, setScheduleData] = useState<MesoScheduleData | null>(null);
  const [zoomIndex, setZoomIndex] = useState(BASE_ZOOM_INDEX);
  const [viewRevision, setViewRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    cachedJson<{ camera: MesoScheduleSource }>("/data/dna/manifest.json")
      .then((manifest) => {
        if (!cancelled) setScheduleData(normalizeMesoScheduleData(manifest.camera));
      })
      .catch(() => {
        if (!cancelled) setScheduleData({ points: [] });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const stepCount = CHOREOGRAPHY.meso.steps.length;

  const applyCamera = useCallback(
    (zoomLevel = zoomIndex) => {
      if (!scheduleData || scheduleData.points.length === 0) return;
      const stepScene = CHOREOGRAPHY.meso.steps[scrollState.step]?.sceneKey;
      const collective = stepScene === "M5_collective" && collectiveBounds;
      const boundsOverride =
        stepScene === "M2_mapping"
          ? { center: MESO_MORPH_CENTER, radius: MESO_MORPH_RADIUS }
          : collective
            ? collectiveBounds
            : undefined;
      const placement = computeScheduledPlacement({
        level: "meso",
        step: scrollState.step,
        stepProgress: scrollState.stepProgress,
        stepCount,
        meta: collective
          ? { ...scheduleData, camera: { padding: MESO_COLLECTIVE_PADDING } }
          : scheduleData,
        points: scheduleData.points,
        aspect: size.width / Math.max(1, size.height),
        isMobile: false,
        zoomIndex: zoomLevel,
        boundsOverride,
      });
      restDistanceRef.current =
        Math.hypot(
          placement.position[0] - placement.target[0],
          placement.position[1] - placement.target[1],
          placement.position[2] - placement.target[2],
        ) / placement.zoomFactor;
      applyThreePlacement({
        camera,
        controls: orbitRef.current,
        placement,
      });
    },
    [camera, collectiveBounds, scheduleData, scrollState.step, scrollState.stepProgress, size.height, size.width, stepCount, zoomIndex],
  );

  useEffect(() => {
    applyCamera();
  }, [applyCamera, viewRevision]);

  useEffect(() => {
    if (actionsRef) {
      actionsRef.current = {
        zoomIn: () => {
          setZoomIndex((current) => Math.max(0, current - 1));
        },
        zoomOut: () => {
          setZoomIndex((current) => Math.min(MAX_ZOOM_INDEX, current + 1));
        },
        fit: () => {
          setZoomIndex(BASE_ZOOM_INDEX);
          setViewRevision((value) => value + 1);
        },
        reset: () => {
          setZoomIndex(BASE_ZOOM_INDEX);
          setViewRevision((value) => value + 1);
        },
      };
    }

    return () => {
      if (actionsRef) actionsRef.current = null;
    };
  }, [actionsRef, applyCamera]);

  return (
    <OrbitControls
      ref={orbitRef}
      makeDefault
      enablePan={false}
      enableZoom
      minDistance={0.5}
      maxDistance={500}
      rotateSpeed={0.7}
      dampingFactor={0.08}
      enableDamping
      onChange={() => {
        if (!orbitRef.current || !restDistanceRef.current) return;
        onMagnificationChange?.(restDistanceRef.current / orbitRef.current.getDistance());
      }}
    />
  );
}
