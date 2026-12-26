"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { LEVEL_CHROME, SCALE_SHORT } from "./levelChrome";
import { getStepContext, localized } from "./pinnedStep";
import { RailLevelTabs, stepLinkLabels } from "./RailNavigation";
import { SceneHeader } from "./SceneHeader";

interface Props {
  activeStep: number;
  lang: string;
  onNext: () => void;
  onPrev: () => void;
  onLevelSwitch: (levelIndex: number) => void;
  onStepSelect: (globalStep: number) => void;
  /** "40 / 59" on the density-update page, null elsewhere. */
  scfCount: string | null;
  onChipTap: () => void;
}

const ARROW =
  "flex w-12 shrink-0 items-center justify-center text-foreground transition-colors enabled:hover:bg-lv-meso-wash disabled:cursor-not-allowed disabled:text-border-strong focus-visible:outline-offset-[-4px]!";

/** The head of a phone's frame: the tabs, the title and the way to the steps on either side. */
export function MobileStatusRow({
  activeStep,
  lang,
  onNext,
  onPrev,
  onLevelSwitch,
  onStepSelect,
  scfCount,
  onChipTap,
}: Props) {
  const ko = lang === "ko";
  const context = getStepContext(activeStep);
  if (!context) return null;
  const { level, step } = context;
  const text = LEVEL_CHROME[level.id].text;
  const labels = stepLinkLabels(activeStep, lang);
  const next = <ChevronRight size={20} strokeWidth={1.75} absoluteStrokeWidth />;

  return (
    <div>
      <RailLevelTabs activeStep={activeStep} lang={lang} onLevelSwitch={onLevelSwitch} onStepSelect={onStepSelect} />
      <SceneHeader activeStep={activeStep} lang={lang} />
      <div className="flex h-12 border-b border-border">
        <button type="button" disabled={activeStep === 0} onClick={onPrev} className={ARROW}
                aria-label={labels.previous} title={labels.previous}>
          <ChevronLeft size={20} strokeWidth={1.75} absoluteStrokeWidth />
        </button>
        <div className="flex min-w-0 flex-1 items-center border-x border-border pl-4">
          <p className={`type-mono-meta shrink-0 text-xs ${text}`}>
            {localized(SCALE_SHORT[level.id], lang)} {step + 1} / {level.steps}
          </p>
          {scfCount ? (
            <button
              type="button"
              onClick={onChipTap}
              title={ko ? "전자 밀도 갱신으로 이동" : "Jump to the density updates"}
              className={`h-full flex-1 text-xs font-medium tabular-nums transition-colors hover:bg-lv-meso-wash focus-visible:outline-offset-[-4px]! ${text}`}
            >
              {ko ? "밀도" : "Update"} {scfCount}
            </button>
          ) : null}
        </div>
        {getStepContext(activeStep + 1) ? (
          <button type="button" onClick={onNext} className={ARROW} aria-label={labels.next} title={labels.next}>
            {next}
          </button>
        ) : (
          <a href="#methods" className={ARROW} aria-label={labels.next} title={labels.next}>
            {next}
          </a>
        )}
      </div>
    </div>
  );
}
