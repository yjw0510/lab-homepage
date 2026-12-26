"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { LEVEL_CHROME, SCALE_SHORT } from "./levelChrome";
import { getStepContext, localized, stepNumeral } from "./pinnedStep";
import { LEVELS, TOTAL_STEPS } from "./scrollState";
import { STEP_COLUMNS, StepTicks } from "./StepTicks";

/** Cells share their borders, so the focus ring is drawn inside the cell. */
const CELL =
  "transition-colors enabled:hover:bg-lv-meso-wash focus-visible:outline-offset-[-4px]!";

/** The rule on a cell's left edge. It stops above the cell's own bottom line. On a phone the first
 *  one would lie on the edge of the screen. */
function CellEdge({ first }: { first: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute bottom-px left-0 top-0 w-px bg-border ${first ? "hidden min-[900px]:block" : ""}`}
    />
  );
}

/** The four levels over their eight steps, two steps under each level. */
export function RailLevelTabs({
  activeStep,
  lang,
  onLevelSwitch,
  onStepSelect,
}: {
  activeStep: number;
  lang: string;
  onLevelSwitch: (levelIndex: number) => void;
  onStepSelect: (globalStep: number) => void;
}) {
  const activeLevel = getStepContext(activeStep)?.level.id;

  return (
    <nav
      data-rail-role="frame"
      aria-label={lang === "ko" ? "층위와 장면" : "Levels and scenes"}
      className="grid min-h-24 grid-rows-[3rem_minmax(3rem,1fr)] bg-surface-raised"
    >
      <div className="grid grid-cols-4">
        {LEVELS.map((level, index) => {
          const active = level.id === activeLevel;
          const chrome = LEVEL_CHROME[level.id];
          return (
            <button
              key={level.id}
              type="button"
              onClick={() => onLevelSwitch(index)}
              aria-label={localized(level.label, lang)}
              aria-current={active ? "true" : undefined}
              className={`relative ${CELL} ${chrome.text} ${
                active ? `${chrome.wash} text-base font-bold` : "text-sm font-semibold"
              }`}
            >
              <CellEdge first={index === 0} />
              {localized(SCALE_SHORT[level.id], lang)}
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 bottom-0 ${active ? `h-0.5 ${chrome.mark}` : `h-px ${chrome.rule}`}`}
              />
            </button>
          );
        })}
      </div>

      <div className="relative grid" style={STEP_COLUMNS}>
        {Array.from({ length: TOTAL_STEPS }, (_, globalStep) => {
          const context = getStepContext(globalStep);
          if (!context) return null;
          const { level, step, config } = context;
          const active = globalStep === activeStep;
          const chrome = LEVEL_CHROME[level.id];
          const numeral = stepNumeral(globalStep + 1);
          return (
            <button
              key={globalStep}
              type="button"
              onClick={() => onStepSelect(globalStep)}
              aria-label={`${numeral} ${localized(config.title, lang)}`}
              title={localized(config.title, lang)}
              aria-current={active ? "step" : undefined}
              // The numeral is centred between the tick and the bottom line, 2px under the middle.
              className={`type-mono-meta relative pt-1 text-[13px] ${CELL} ${
                level.id === activeLevel ? chrome.wash : ""
              } ${active ? chrome.text : "text-muted-foreground"}`}
            >
              {step === 0 ? <CellEdge first={globalStep === 0} /> : null}
              {numeral}
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 bottom-0 ${active ? `h-1 ${chrome.mark}` : "h-px bg-border"}`}
              />
            </button>
          );
        })}
        <div className="pointer-events-none absolute inset-x-0 top-0">
          <StepTicks activeStep={activeStep} hang />
        </div>
      </div>
    </nav>
  );
}

export function stepLinkLabels(activeStep: number, lang: string) {
  const ko = lang === "ko";
  const previous = getStepContext(activeStep - 1);
  const next = getStepContext(activeStep + 1);
  // After the last step, Next leads to the method overview on the same page.
  const nextTitle = next
    ? localized(next.config.title, lang)
    : ko ? "멀티스케일 계산 방법" : "Multiscale methods";
  return {
    previous: previous
      ? `${ko ? "이전" : "Previous"}: ${localized(previous.config.title, lang)}`
      : ko ? "이전 화면" : "Previous screen",
    next: `${ko ? "다음" : "Next"}: ${nextTitle}`,
    nextTitle,
  };
}

/** Where the reader is within the level, the way out to the method's own page, and the way to the
 *  steps on either side. Its scale and its columns are those of the tabs above. */
export function RailStepNav({
  activeStep,
  lang,
  onPrev,
  onNext,
}: {
  activeStep: number;
  lang: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  const ko = lang === "ko";
  const context = getStepContext(activeStep);
  if (!context) return null;
  const { level, step } = context;
  const next = getStepContext(activeStep + 1);
  const chrome = LEVEL_CHROME[level.id];
  // Next wears the ink of the level it leads to, and names that level when it is another one.
  const nextInk = LEVEL_CHROME[next?.level.id ?? level.id].text;
  const labels = stepLinkLabels(activeStep, lang);
  const nextCell = "flex min-w-0 items-center justify-between gap-4 border-l border-border py-2 pl-[15px] pr-3.5 text-left";
  const nextBody = (
    <>
      <span className="min-w-0">
        <span className={`type-mono-meta mb-1 block text-xs leading-4 ${nextInk}`}>
          {ko ? "다음" : "Next"}
          {next ? ` ${stepNumeral(activeStep + 2)}` : ""}
          {next && next.level.id !== level.id ? ` · ${localized(SCALE_SHORT[next.level.id], lang)}` : ""}
        </span>
        <span className="block break-keep text-sm font-semibold leading-5 text-foreground">
          {labels.nextTitle}
        </span>
      </span>
      <ArrowRight className={`shrink-0 ${nextInk}`} size={20} strokeWidth={1.75} absoluteStrokeWidth />
    </>
  );

  return (
    <nav
      data-rail-role="nav"
      aria-label={ko ? "이전과 다음" : "Previous and next"}
      className="relative grid min-h-32 grid-rows-[minmax(47px,1fr)_minmax(min-content,80px)] border-t border-border-strong
                 bg-surface-raised min-[900px]:min-h-[120px]"
    >
      <div className="relative flex items-stretch justify-between pl-4 min-[900px]:pl-6">
        <p className={`type-mono-meta self-center pb-2 text-[13px] ${chrome.text}`}>
          {localized(SCALE_SHORT[level.id], lang)} {step + 1} / {level.steps}
        </p>
        <Link
          href={`/${lang}/multiscale/${level.id}`}
          className={`flex items-center gap-2 pb-2 pl-4 pr-4 text-[13px] font-medium text-muted-foreground
                      transition-colors hover:bg-lv-meso-wash hover:text-foreground focus-visible:outline-offset-[-4px]!
                      min-[900px]:pr-6`}
        >
          {ko ? "이 방법 자세히 보기" : "More on this method"}
          <ArrowUpRight className={chrome.text} size={16} strokeWidth={1.75} absoluteStrokeWidth />
        </Link>
        <div className="absolute inset-x-0 bottom-0">
          <StepTicks activeStep={activeStep} />
        </div>
      </div>

      <div className="grid min-h-[72px] grid-cols-[25%_minmax(0,1fr)] border-t border-border">
        <button
          type="button"
          disabled={activeStep === 0}
          onClick={onPrev}
          aria-label={labels.previous}
          title={labels.previous}
          className={`flex items-center justify-center text-foreground enabled:bg-background disabled:cursor-not-allowed disabled:text-border-strong ${CELL}`}
        >
          <ArrowLeft size={20} strokeWidth={1.75} absoluteStrokeWidth />
        </button>
        {next ? (
          <button type="button" onClick={onNext} aria-label={labels.next} title={labels.next} className={`${nextCell} ${CELL}`}>
            {nextBody}
          </button>
        ) : (
          <a
            href="#methods"
            aria-label={labels.next}
            title={labels.next}
            className={`${nextCell} transition-colors hover:bg-lv-meso-wash focus-visible:outline-offset-[-4px]!`}
          >
            {nextBody}
          </a>
        )}
      </div>
      <span aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-px bg-border min-[900px]:block" />
    </nav>
  );
}
