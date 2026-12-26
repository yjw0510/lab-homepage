import type { ReactNode } from "react";

/** The desktop row between the title and the scene: the scene's key on the left, the camera group
 *  8px inside the right end. */
export function SceneTools({ legend, camera }: { legend: ReactNode; camera: ReactNode }) {
  return (
    // The container is as wide as the stage, so the legend can measure in the frame's columns.
    <div className="@container min-w-0 border-b border-border">
      <div className="flex h-full items-center justify-between gap-6 pl-6 pr-2">
        {legend}
        {camera ? (
          <div
            data-testid="multiscale-camera-controls"
            className="relative grid h-12 shrink-0 auto-cols-[3rem] grid-flow-col after:pointer-events-none after:absolute after:inset-0 after:border after:border-border"
          >
            {camera}
          </div>
        ) : null}
      </div>
    </div>
  );
}
