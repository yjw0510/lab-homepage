"use client";

import { useEffect, useMemo, useState, type MutableRefObject } from "react";
import { withBasePath } from "@/lib/basePath";
import type { ResearchCameraActions } from "../molstar/shared";
import { useMeasuredBox } from "../useMeasuredBox";
import { MlffInsidePage } from "./MlffInsidePage";
import { MlffOverviewPage } from "./MlffOverviewPage";
import { buildArrangements, buildNeighborhood } from "./mlffGeometry";
import { stageLayout, stageShape } from "./mlffLayout";
import type { MlffSceneData, MlffSystemData, MlffVisualData } from "./mlffTypes";

interface MlffSchematicStageProps {
  mobileSceneHeight?: number;
  sceneKey?: string;
  lang?: string;
  isMobile: boolean;
  /** Nothing here moves on its own and there is no camera. Both are part of the props that
   *  VisualStage gives to every stage. */
  reducedMotion?: boolean;
  actionsRef?: MutableRefObject<ResearchCameraActions | null>;
}

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(withBasePath(path), { cache: "force-cache" });
  if (!response.ok) throw new Error(`${path} ${response.status}`);
  return response.json() as Promise<T>;
}

export function MlffSchematicStage({
  sceneKey,
  lang = "en",
  isMobile,
  mobileSceneHeight,
}: MlffSchematicStageProps) {
  const [data, setData] = useState<MlffVisualData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const ko = lang === "ko";
  const inside = sceneKey === "L5_energy_force";
  const [stageRef, stage] = useMeasuredBox<HTMLDivElement>({ width: 0, height: 0 });

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      loadJson<MlffSystemData>("/data/multiscale/mlff/system.json"),
      loadJson<MlffSceneData>("/figures/mlff-scenes/scenes.json"),
    ])
      .then(([system, scenes]) => {
        if (!cancelled) setData({ system, scenes });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const atoms = useMemo(() => data && {
    arrangements: buildArrangements(data.scenes),
    hood: buildNeighborhood(data.system, data.scenes.waterView),
  }, [data]);

  const { stacked, height } = stageShape(stage.width, isMobile ? null : stage.height);
  const layout = stageLayout(stage.width, height, stacked, ko);

  return (
    <div
      ref={stageRef}
      className={`mlff-schematic-stage relative w-full bg-background ${isMobile ? "" : "h-full"}`}
      // On a phone the panels set the height. Until they are drawn, hold the place they will take.
      style={isMobile && !atoms ? { height: mobileSceneHeight } : undefined}
      data-testid="multiscale-render-surface"
      data-scene={inside ? "inside" : "overview"}
    >
      {loadError ? (
        <div className="grid h-full place-items-center border border-primary/30 bg-accent/30 px-8 text-center text-sm text-muted-foreground">
          {ko ? "그림을 불러오지 못했습니다. 페이지를 새로 고쳐 주세요." : "The figure could not load. Reload the page to try again."}
        </div>
      ) : atoms && data && stage.width > 0 ? (
        // A percentage, not the measured height: a length would keep the frame's row from
        // shrinking again.
        <div
          className="flex min-h-full flex-col"
          style={{ padding: `${layout.padY}px 0`, minHeight: isMobile && !stacked ? height : undefined }}
        >
          {inside ? (
            <MlffInsidePage layout={layout} ko={ko} hood={atoms.hood} view={data.scenes.waterView} />
          ) : (
            <MlffOverviewPage
              layout={layout}
              ko={ko}
              arrangements={atoms.arrangements}
              cutoff={data.system.cutoff}
              view={data.scenes.moleculeView}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
