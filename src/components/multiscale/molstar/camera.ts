import type { MutableRefObject } from "react";
import { PluginCommands } from "molstar/lib/mol-plugin/commands.js";
import { Vec3 } from "molstar/lib/mol-math/linear-algebra.js";
import type { CameraSnapshotLike, PluginLike, ResearchCameraActions } from "./sceneTypes";

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

export async function fitScene(plugin: PluginLike, durationMs = 0): Promise<CameraSnapshotLike | null> {
  const before = plugin.canvas3d?.camera.getSnapshot() as CameraSnapshotLike | undefined;
  await PluginCommands.Camera.Reset(plugin, { durationMs });
  // The command only queues the reset; Mol* applies it inside its render loop, so the
  // snapshot is still the previous camera the moment the command resolves. Mol*'s own
  // automatic re-fit used to correct that a frame later. With `manualReset` on nothing does,
  // and reading early left every MLFF panel framed at Mol*'s default 10 A radius, which drew
  // the molecules as specks. Wait for the camera to actually move.
  for (let frame = 0; frame < 12; frame++) {
    await nextFrame();
    const now = plugin.canvas3d?.camera.getSnapshot() as CameraSnapshotLike | undefined;
    if (now && (!before || !Vec3.exactEquals(now.position, before.position))) return now;
  }
  return (plugin.canvas3d?.camera.getSnapshot() as CameraSnapshotLike | undefined) ?? null;
}

export function bindResearchCameraActions(
  plugin: PluginLike,
  actionsRef: MutableRefObject<ResearchCameraActions | null> | undefined,
  defaultSnapshotRef: MutableRefObject<CameraSnapshotLike | null>,
) {
  if (!actionsRef) return;

  actionsRef.current = {
    // `radius` scales with the position. The camera is a perspective one, so its distance from
    // the target sets the magnification, and Mol* puts the clip planes at that distance minus
    // and plus `radius`. Scaled together, they keep their proportion at every zoom.
    zoomIn: () => {
      const current = plugin.canvas3d?.camera.getSnapshot();
      if (!current) return;
      plugin.managers.camera.setSnapshot(scaleSnapshot(current, 0.86), 150);
    },
    zoomOut: () => {
      const current = plugin.canvas3d?.camera.getSnapshot();
      if (!current) return;
      plugin.managers.camera.setSnapshot(scaleSnapshot(current, 1.18), 150);
    },
    fit: () => {
      void fitScene(plugin, 150).then((snapshot) => {
        defaultSnapshotRef.current = snapshot;
      });
    },
    // Already declared on the interface and reachable from window.__multiscaleDebug; the scenes
    // animate, so pixel differences alone cannot tell a camera move from the trajectory playing.
    getMetrics: () => {
      const current = plugin.canvas3d?.camera.getSnapshot();
      if (!current) return null;
      return {
        radius: current.radius,
        radiusMax: current.radiusMax,
        distance: Vec3.distance(current.position, current.target),
      };
    },
    reset: () => {
      if (defaultSnapshotRef.current) {
        plugin.managers.camera.setSnapshot(defaultSnapshotRef.current, 150);
      } else {
        void fitScene(plugin, 150).then((snapshot) => {
          defaultSnapshotRef.current = snapshot;
        });
      }
    },
  };
}

export function scaleSnapshot<T extends CameraSnapshotLike>(snapshot: T, factor: number): T {
  const target = snapshot.target;
  const position = snapshot.position;
  const direction = Vec3.sub(Vec3(), position, target);
  Vec3.scale(direction, direction, factor);
  return {
    ...snapshot,
    position: Vec3.add(Vec3(), target, direction),
    radius: snapshot.radius * factor,
  };
}
