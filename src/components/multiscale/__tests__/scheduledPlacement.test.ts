import { describe, expect, it, vi } from "vitest";
import { computeCameraDistance } from "../cameraFraming";
import {
  applyMolstarPlacement,
  computeScheduledPlacement,
  type SubsetAwareData,
} from "../multiscaleViewRuntime";
import { BASE_ZOOM_INDEX, getViewSpec } from "../multiscaleViewSchedule";
import type { PluginLike } from "../molstar/shared";

type PlacementInput = Parameters<typeof computeScheduledPlacement>[0];

/** The DFT page at rest on a square canvas, over a 6-8-10 triangle whose centroid is (2, 8/3, 0). */
const place = (overrides: Partial<PlacementInput> = {}) =>
  computeScheduledPlacement({
    level: "dft",
    step: 0,
    stepProgress: 0,
    stepCount: 2,
    points: [[0, 0, 0], [6, 0, 0], [0, 8, 0]],
    aspect: 1,
    isMobile: false,
    zoomIndex: BASE_ZOOM_INDEX,
    ...overrides,
  });

const distanceOf = ({ position, target }: { position: number[]; target: number[] }) =>
  Math.hypot(...position.map((value, axis) => value - target[axis]));

const framed = (radius: number, padding: number) =>
  computeCameraDistance({ radius, fovDeg: 50, aspect: 1, padding });

const BOUNDS = { center: [1, 2, 3] as [number, number, number], radius: 10 };
const META: SubsetAwareData = {
  anchors: { molecule_center: [7, 7, 7] },
  camera: { target: [9, 9, 9], radius: 4, padding: 2, forward: [0, 0, 5] },
};

describe("computeScheduledPlacement", () => {
  it("frames the subset's centroid bounds from the scheduled direction", () => {
    const spec = getViewSpec("dft", 0);
    const placement = place();
    const radius = Math.hypot(2, 8 - 8 / 3);
    expect(placement.radius).toBeCloseTo(radius, 6);
    expect(placement.center[1]).toBeCloseTo(8 / 3, 6);
    // No anchor in the metadata, so the camera looks at the origin.
    expect(placement.target).toEqual([0, 0, 0]);
    expect(distanceOf(placement)).toBeCloseTo(framed(radius, spec.padding), 6);
    const azimuth = (Math.atan2(placement.position[0], placement.position[2]) * 180) / Math.PI;
    expect(azimuth).toBeCloseTo(spec.azimuthDeg, 6);
  });

  it("takes target, radius, padding and direction from the asset's camera metadata", () => {
    const placement = place({ meta: META });
    expect(placement.target).toEqual([9, 9, 9]);
    expect(placement.radius).toBe(4);
    expect(distanceOf(placement)).toBeCloseTo(framed(4, 2), 6);
    expect(placement.position[2]).toBeCloseTo(9 + framed(4, 2), 6);
  });

  it("lets a bounds override win over the metadata's target and radius only", () => {
    const placement = place({ meta: META, boundsOverride: BOUNDS });
    expect(placement.target).toEqual(BOUNDS.center);
    expect(placement.radius).toBe(BOUNDS.radius);
    // Padding and forward still come from the metadata.
    expect(placement.position[0]).toBeCloseTo(1, 6);
    expect(placement.position[1]).toBeCloseTo(2, 6);
    expect(placement.position[2]).toBeCloseTo(3 + framed(10, 2), 6);
  });

  it("scales the distance, not the framed radius, by the zoom rung", () => {
    const rest = place({ boundsOverride: BOUNDS });
    const closer = place({ boundsOverride: BOUNDS, zoomIndex: BASE_ZOOM_INDEX - 1 });
    expect(closer.zoomFactor).toBe(0.8);
    expect(closer.radius).toBe(rest.radius);
    expect(distanceOf(closer) / distanceOf(rest)).toBeCloseTo(0.8, 6);
    // Past the end of the ladder it holds the last rung.
    expect(place({ zoomIndex: -5 }).zoomFactor).toBe(place({ zoomIndex: 0 }).zoomFactor);
  });
});

describe("applyMolstarPlacement", () => {
  const apply = (radiusMax: number, zoomFactor: number) => {
    const setSnapshot = vi.fn();
    const plugin = {
      canvas3d: { camera: { getSnapshot: () => ({ radiusMax, fov: 0.7 }) } },
      managers: { camera: { setSnapshot } },
    } as unknown as PluginLike;
    const placement = { ...place({ boundsOverride: BOUNDS }), zoomFactor };
    return { snapshot: applyMolstarPlacement(plugin, placement, 0), setSnapshot };
  };

  it("keeps the camera's other fields and hands the snapshot on", () => {
    const { snapshot, setSnapshot } = apply(0, 1);
    expect(snapshot).toMatchObject({ fov: 0.7, radius: 10, radiusMax: 20 });
    expect(Array.from(snapshot!.target)).toEqual(BOUNDS.center);
    expect(setSnapshot).toHaveBeenCalledWith(snapshot, 0);
  });

  it("floors the radius at 0.8 of the painted one and never lowers radiusMax", () => {
    expect(apply(0, 0.26).snapshot?.radius).toBeCloseTo(8, 6);
    expect(apply(0, 3.05).snapshot?.radius).toBeCloseTo(30.5, 6);
    expect(apply(50, 1).snapshot?.radiusMax).toBe(50);
  });

  it("does nothing before the canvas has a camera", () => {
    expect(applyMolstarPlacement({} as PluginLike, place())).toBeNull();
  });
});
