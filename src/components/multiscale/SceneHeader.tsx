import { LEVEL_CHROME } from "./levelChrome";
import { getStepContext, localized, stepNumeral } from "./pinnedStep";
import { TOTAL_STEPS } from "./scrollState";
import { StepTicks } from "./StepTicks";

/**
 * The number plate and the title of the step on screen.
 *
 * The plate is one of the frame's twelve columns wide on desktop and a fifth of a phone's screen,
 * and never narrower than its numerals: 36px for two 30px figures, 4px, 25px for the total and 8px
 * on either side.
 */
export function SceneHeader({ activeStep, lang }: { activeStep: number; lang: string }) {
  const context = getStepContext(activeStep);
  if (!context) return null;
  const { level, config } = context;
  const chrome = LEVEL_CHROME[level.id];

  return (
    <header
      data-testid="multiscale-scene-title"
      className="grid min-h-24 min-w-0 grid-cols-[minmax(81px,20%)_minmax(0,1fr)] border-b border-border
                 bg-surface-raised min-[900px]:grid-cols-[minmax(81px,12.5%)_minmax(0,1fr)]"
    >
      <div className={`relative ${chrome.wash}`}>
        <p className={`absolute inset-x-0 top-[calc(50%-26px)] flex h-9 items-baseline justify-center gap-1 leading-9 min-[1200px]:gap-2 ${chrome.text}`}>
          <span className="type-quiet text-[30px] leading-9 min-[1200px]:text-[37px]">
            {stepNumeral(activeStep + 1)}
          </span>
          <span className="type-mono-meta text-xs text-muted-foreground">
            / {stepNumeral(TOTAL_STEPS)}
          </span>
        </p>
        <div className="absolute inset-x-[12.5%] top-[calc(50%+10px)] border-b border-border-strong">
          <StepTicks activeStep={activeStep} />
        </div>
      </div>

      <div className={`flex min-w-0 flex-col justify-center border-l ${chrome.line} py-[15px] pl-[15px] pr-4 min-[900px]:pl-[23px] min-[900px]:pr-6`}>
        <div key={activeStep} className="multiscale-scene-title-inner">
          {/* Each entry carries its own divider and the row is pulled left by that much inside a
              clip, so an entry that wraps to a new line leaves its divider outside. */}
          <div className="overflow-hidden">
            <p className="-ml-8 flex flex-wrap leading-5">
              <span className={`pl-8 text-sm font-semibold leading-5 ${chrome.text}`}>
                {localized(level.label, lang)}
              </span>
              <span className="type-mono-meta relative pl-8 text-xs leading-5 text-muted-foreground before:absolute before:left-4 before:top-1 before:h-3 before:w-px before:bg-border-strong">
                {localized(level.scale, lang)}
              </span>
            </p>
          </div>
          <h2 className="type-heading mt-1 break-keep text-lg leading-6 text-foreground min-[900px]:text-[1.3125rem] min-[900px]:leading-7 min-[1200px]:text-[1.75rem] min-[1200px]:leading-9">
            {localized(config.title, lang)}
          </h2>
        </div>
      </div>
    </header>
  );
}
