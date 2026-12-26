"use client";

import { Fragment } from "react";
import { EquationDisplay } from "./equations/EquationDisplay";
import { PlotSlot } from "./plots/PlotSlot";
import { LEVEL_CHROME } from "./levelChrome";
import type { StepConfig } from "./levelData";
import { localized } from "./pinnedStep";
import { RailBody, RailProvenance, RailSection, ScfCriterion } from "./RailContent";
import { RailLevelTabs, RailStepNav } from "./RailNavigation";
import type { LevelConfig, ScrollState } from "./scrollState";
import type { AllAtomForceFieldTerm } from "./allatom/allAtomPagePolicy";
import { useRailScroll } from "./useRailScroll";

export { LEVEL_CHROME, SCALE_SHORT } from "./levelChrome";

export interface RightRailProps {
  scrollState: ScrollState;
  level: LevelConfig;
  stepConfig: StepConfig;
  /** Of the eight, from 0. */
  activeStep: number;
  equationKey: string;
  lang: string;
  isMobile: boolean;
  /** The density run's stopping threshold in Ha, on the page that shows the run. */
  scfThreshold?: number;
  onNext: () => void;
  onPrev: () => void;
  onLevelSwitch: (levelIndex: number) => void;
  onStepSelect: (globalStep: number) => void;
  allAtomActiveTerm?: AllAtomForceFieldTerm | null;
  allAtomSelectedTerm?: AllAtomForceFieldTerm | null;
  onAllAtomTermHover?: (term: AllAtomForceFieldTerm) => void;
  onAllAtomTermLeave?: () => void;
  onAllAtomTermToggle?: (term: AllAtomForceFieldTerm) => void;
  interactionHint?: string;
}

/** The frame's reading column: the tabs, the text and the pager. On a phone the tabs lead the page
 *  (MobileStatusRow) and the other two follow the scene. */
export function RightRail({
  scrollState,
  level,
  stepConfig,
  activeStep,
  equationKey,
  lang,
  isMobile,
  scfThreshold,
  onNext,
  onPrev,
  onLevelSwitch,
  onStepSelect,
  allAtomActiveTerm,
  allAtomSelectedTerm,
  onAllAtomTermHover,
  onAllAtomTermLeave,
  onAllAtomTermToggle,
  interactionHint,
}: RightRailProps) {
  const { railRef, railMask, railContinues, railFloor } = useRailScroll({
    scrollState,
    lang,
    isStack: isMobile,
  });
  const isForceFieldStep = stepConfig.sceneKey === "A3_forcefield";
  // On the force-field step the reader's selection is what lights a term, so nothing is lit
  // until they pick one.
  const equationActiveTerms = isForceFieldStep
    ? (allAtomSelectedTerm ? [allAtomSelectedTerm] : [])
    : stepConfig.activeTerms;
  const place = `${localized(level.label, lang)}: ${localized(stepConfig.title, lang)}`;

  const blockQuestion = (
    <div data-rail-role="frame" className="px-4 pb-5 pt-4 min-[900px]:pl-[23px] min-[900px]:pr-6 min-[900px]:pt-6">
      <p className={`type-mono-meta mb-2 text-xs leading-4 ${LEVEL_CHROME[level.id].text}`}>
        {lang === "ko" ? "질문" : "Question"}
      </p>
      <p className="type-lead break-keep text-base leading-6 text-foreground">
        {localized(stepConfig.question, lang)}
      </p>
    </div>
  );

  const blockBody = (
    <RailBody levelId={level.id} config={stepConfig} lang={lang} withTakeaway={scrollState.step === 0} />
  );

  const blockEquation = stepConfig.showEquation !== false ? (
    <RailSection role="frame">
      <EquationDisplay
        equationKey={equationKey}
        activeTerms={equationActiveTerms}
        accentColor={level.color}
        lang={lang}
        detailMode={stepConfig.equationDetailMode}
        interactiveTerms={isForceFieldStep ? ["Ubond", "Uangle", "Udihedral", "UvdW", "UCoul"] : undefined}
        hoveredTerm={allAtomActiveTerm}
        selectedTerm={allAtomSelectedTerm}
        onTermHover={onAllAtomTermHover}
        onTermLeave={onAllAtomTermLeave}
        onTermClick={onAllAtomTermToggle}
      />
    </RailSection>
  ) : null;

  // The density run is plotted on the slider under the scene, so the rail does not plot it again.
  const blockPlot = stepConfig.plotType && stepConfig.plotType !== "scf" ? (
    <RailSection role="instrument">
      <PlotSlot
        plotType={stepConfig.plotType}
        progress={scrollState.stepProgress}
        accentColor={level.color}
        lang={lang}
        activeTerm={allAtomActiveTerm}
        selectedTerm={allAtomSelectedTerm}
        onTermHover={onAllAtomTermHover}
        onTermLeave={onAllAtomTermLeave}
        onTermToggle={onAllAtomTermToggle}
      />
    </RailSection>
  ) : null;

  const blockHint = scfThreshold !== undefined || interactionHint ? (
    <RailSection role="frame">
      {scfThreshold === undefined ? null : <ScfCriterion threshold={scfThreshold} lang={lang} />}
      {interactionHint ? (
        <p className="break-keep text-sm leading-[22px] text-muted-foreground">{interactionHint}</p>
      ) : null}
    </RailSection>
  ) : null;

  const blockProvenance = <RailProvenance levelId={level.id} config={stepConfig} lang={lang} />;

  // Reading order: the question and the prose come before anything the reader operates, so eight
  // lines of the prose are on screen before any scrolling (DESIGN.md §3a).
  const composition = [blockQuestion, blockBody, blockEquation, blockPlot, blockHint, blockProvenance];

  const article = (
    <div
      ref={railRef}
      {...(isMobile
        ? {}
        : { tabIndex: 0, role: "region", "aria-label": place, "data-rail-scroll": "" })}
      // No overscroll containment: below the instrument is the overview section, and containing the
      // chain here removes the reader's only wheel path to it.
      data-rail-continues={railContinues}
      className={
        isMobile
          ? ""
          : "scrollbar-hide absolute inset-y-0 left-px right-0 overflow-y-auto focus-visible:outline-offset-[-4px]!"
      }
      style={railMask ? { maskImage: railMask, WebkitMaskImage: railMask } : undefined}
    >
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{place}</div>
      {composition.map((block, i) => (block ? <Fragment key={i}>{block}</Fragment> : null))}
    </div>
  );
  const pager = <RailStepNav activeStep={activeStep} lang={lang} onPrev={onPrev} onNext={onNext} />;

  if (isMobile) {
    return (
      <div data-testid="multiscale-right-rail">
        {article}
        {pager}
      </div>
    );
  }

  return (
    <div data-testid="multiscale-right-rail" className="row-span-4 grid min-h-0 grid-rows-subgrid">
      <RailLevelTabs activeStep={activeStep} lang={lang} onLevelSwitch={onLevelSwitch} onStepSelect={onStepSelect} />
      {/* One scroll context. The text itself scrolls; nothing inside it does. */}
      <div className="relative row-span-2 bg-background" style={{ minHeight: railFloor }}>
        {article}
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-px bg-border" />
      </div>
      {pager}
    </div>
  );
}
