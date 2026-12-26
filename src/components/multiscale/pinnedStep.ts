import { CHOREOGRAPHY, type StepConfig } from "./levelData";
import { LEVELS, TOTAL_STEPS, type LevelConfig } from "./scrollState";

/** Where a step rests on its own 0 to 1 progress. */
export const STEP_HOLD_PROGRESS = 0.8;

/** The step a `?step=` value names. Anything that is not a number is the first one. */
export function parseInitialStep(raw: string | null) {
  if (raw === null) return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(0, Math.min(TOTAL_STEPS - 1, Math.trunc(n))) : 0;
}

export interface StepContext {
  level: LevelConfig;
  /** 0-based within the level. */
  step: number;
  config: StepConfig;
}

/** The level and copy of one of the eight steps, or null past either end. */
export function getStepContext(globalStep: number): StepContext | null {
  let step = globalStep;
  if (step < 0) return null;
  for (const level of LEVELS) {
    if (step < level.steps) return { level, step, config: CHOREOGRAPHY[level.id].steps[step] };
    step -= level.steps;
  }
  return null;
}

export function localized(text: { en: string; ko: string }, lang: string) {
  return lang === "ko" ? text.ko : text.en;
}

/** Step numbers and their total are both written with two digits. */
export function stepNumeral(count: number) {
  return String(count).padStart(2, "0");
}

const HINTS: Record<string, { en: string; ko: string }> = {
  M2_mapping: {
    en: "Watch the DNA double helix turn into a chain of beads. The next screen shows many polymer chains made of beads moving together.",
    ko: "DNA 이중 나선이 한 줄로 이어진 비드로 바뀌는 과정을 보세요. 다음 화면에서는 비드로 나타낸 고분자 사슬 여럿이 함께 움직입니다.",
  },
  A3_forcefield: {
    en: "Pick an interaction below the scene to see what it does.",
    ko: "상호작용이 하는 일을 보려면 그림 아래에서 하나를 선택하세요.",
  },
  D4_scf: {
    en: "Drag the slider to see how the electron density and the energy change with each update.",
    ko: "슬라이더를 움직이면 전자 밀도가 갱신되는 과정과 그때의 에너지 변화를 함께 볼 수 있습니다.",
  },
};

export function getInteractionHint(sceneKey: string, lang: string) {
  const hint = HINTS[sceneKey];
  return hint ? localized(hint, lang) : undefined;
}
