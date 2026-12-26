import { LEVEL_CHROME } from "./levelChrome";
import { getStepContext } from "./pinnedStep";
import { TOTAL_STEPS } from "./scrollState";

/** One column per step. Every scale in the frame is cut this way, so a step sits at the same share
 *  of the number plate, of the tabs and of the pager. */
export const STEP_COLUMNS = { gridTemplateColumns: `repeat(${TOTAL_STEPS}, minmax(0, 1fr))` };

/** The eight steps as ticks: 12px and 2px wide in the level's ink for the one on screen, 6px and
 *  1px for the others. They stand on the line below them, or hang from the one above. */
export function StepTicks({ activeStep, hang = false }: { activeStep: number; hang?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none grid h-3 ${hang ? "items-start" : "items-end"}`}
      style={STEP_COLUMNS}
    >
      {Array.from({ length: TOTAL_STEPS }, (_, step) => {
        const level = getStepContext(step)?.level.id ?? "dft";
        return (
          <span
            key={step}
            className={`justify-self-center ${
              step === activeStep ? `h-3 w-0.5 ${LEVEL_CHROME[level].mark}` : "h-1.5 w-px bg-border-strong"
            }`}
          />
        );
      })}
    </span>
  );
}
