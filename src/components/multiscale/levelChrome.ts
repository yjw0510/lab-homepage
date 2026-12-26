import type { LevelId } from "./scrollState";

/** Short level names for the places that have no room for the full label: the tier tabs, the
 *  step counter and the Next eyebrow. */
export const SCALE_SHORT: Record<string, { en: string; ko: string }> = {
  dft: { en: "DFT", ko: "DFT" },
  mlff: { en: "MLFF", ko: "MLFF" },
  allatom: { en: "All-atom", ko: "전원자" },
  meso: { en: "Meso", ko: "메조" },
};

/** Level identity chrome (mode-aware tokens in globals.css). Values are full literal class
 *  strings so Tailwind can compile them: `text` is the level's ink on a raised surface or a wash,
 *  `line` its translucent border, `rule` the same line drawn as a filled box, `wash` the broad
 *  tint and `mark` the solid ink of ticks and bars. */
export const LEVEL_CHROME: Record<
  LevelId,
  { text: string; line: string; rule: string; wash: string; mark: string }
> = {
  dft: { text: "text-lv-dft-text", line: "border-lv-dft-line", rule: "bg-lv-dft-line", wash: "bg-lv-dft-wash", mark: "bg-lv-dft" },
  mlff: { text: "text-lv-mlff-text", line: "border-lv-mlff-line", rule: "bg-lv-mlff-line", wash: "bg-lv-mlff-wash", mark: "bg-lv-mlff" },
  allatom: { text: "text-lv-aa", line: "border-lv-aa-line", rule: "bg-lv-aa-line", wash: "bg-lv-aa-wash", mark: "bg-lv-aa" },
  meso: { text: "text-lv-meso", line: "border-lv-meso-line", rule: "bg-lv-meso-line", wash: "bg-lv-meso-wash", mark: "bg-lv-meso" },
};
