"use client";

import { LINE } from "@/lib/lineWeight";
import { DENSITY_RAMP } from "./densityRamp";
import { LEVEL_CHROME } from "./levelChrome";
import { BANDS } from "./plots/AllAtomCoordinationPlot";
import type { ScrollState } from "./scrollState";

/** What the scene is, by level and step, on the pages whose colours need no key. */
const SCENE_NAME: Record<string, { en: string; ko: string } | undefined> = {
  "dft-1": { en: "PO-T2T", ko: "PO-T2T" },
  "meso-0": { en: "Double helix", ko: "이중 나선" },
  "meso-1": { en: "Polymer melt", ko: "고분자 용융체" },
};

/**
 * The key to whatever the scene is colour-coding, on the row that carries the camera buttons. Both
 * compositions render it, so a phone also says what the ion colours and the density ramp mean.
 */
export function SceneLegend({
  scrollState,
  lang,
  className = "",
  dftOutputMode,
}: {
  scrollState: ScrollState;
  lang: string;
  className?: string;
  /** Which surface the DFT outputs page is drawing; the orbitals need a sign key, the density none. */
  dftOutputMode?: "density" | "homo" | "lumo";
}) {
  const ko = lang === "ko";
  const { level, step } = scrollState;

  // The samples stay on one line and drop under the title together when both do not fit.
  const samples = (testId: string, title: string, entries: { color: string; name: string }[]) => (
    <div className={`flex flex-wrap items-center gap-x-6 gap-y-1 ${className}`} data-testid={testId}>
      <span className="text-xs font-medium leading-5 text-muted-foreground">{title}</span>
      <span className="flex gap-4">
        {entries.map(({ color, name }) => (
          <span key={name} className="flex items-center gap-2 whitespace-nowrap text-sm font-medium leading-5 text-foreground">
            <span className="h-3 w-3 shrink-0 border border-lv-meso-line bg-clip-padding" style={{ backgroundColor: color }} />
            {name}
          </span>
        ))}
      </span>
    </div>
  );

  if (level === "allatom" && step === 0) {
    // One lithium and the oxygens holding it, drawn as PURPLE and CYAN in MolstarElectrolyteStage.
    // Without a key nothing said which sphere was the ion.
    return samples("highlight-legend", ko ? "강조한 원자" : "Highlighted atoms", [
      { color: "#8b5cf6", name: ko ? "리튬 이온(Li⁺)" : "Li⁺ ion" },
      { color: "#06b6d4", name: ko ? "Li⁺ 옆 산소" : "O next to Li⁺" },
    ]);
  }

  if (level === "allatom" && step === 1) {
    // The coloured spheres are the ions; the count is what colours them. Titled by the count
    // alone, the swatches read as if they were oxygen atoms.
    return samples(
      "coordination-legend",
      ko ? "산소 수에 따른 Li⁺ 색" : "Li⁺ colored by O neighbors",
      BANDS.map(({ color, name }) => ({ color, name })),
    );
  }

  if (level === "dft" && step === 1 && (dftOutputMode === "homo" || dftOutputMode === "lumo")) {
    // The lobes are the orbital's two signs, RED and BLUE in molstar/appearance.ts. On a page about
    // where charge sits, red and blue unlabelled read as positive and negative charge.
    return samples("orbital-sign-legend", ko ? "오비탈 부호" : "Orbital sign", [
      { color: "#fb7185", name: "+" },
      { color: "#2f74ff", name: "−" },
    ]);
  }

  if (level === "dft" && step === 0) {
    // The SCF surface is the total density; the colour on it is this iteration against the
    // converged one. Continuous, so a strip rather than swatches. Signed: valueColor puts zero
    // difference at the ramp's middle, so a converged surface is uniformly the centre colour and
    // the ends mean less and more density than the final, not a small and a large difference.
    const intervals = DENSITY_RAMP.length - 1;
    const percent = (stop: number) => `${(100 * stop) / intervals}%`;
    return (
      <div className={`flex flex-wrap items-center ${className}`} data-testid="density-legend">
        {/* On a wide screen the ramp starts on the scene title's left edge, one column of the frame in. */}
        <span
          className={`pr-4 text-xs font-medium leading-4 text-muted-foreground min-[900px]:min-w-[25cqw] ${
            ko ? "min-[1200px]:min-w-[12.5cqw]" : ""
          }`}
        >
          {ko ? "최종 전자 밀도와 비교" : "Compared with the final density"}
        </span>
        {/* An even width leaves the 2px tick at zero difference with the same number of pixels on
            either side. */}
        <span className="mt-1 block min-w-36 flex-1 min-[900px]:max-w-[round(down,25cqw,2px)]">
          <span
            className="block h-2"
            style={{ background: `linear-gradient(to right, ${DENSITY_RAMP.join(", ")})` }}
          />
          <span aria-hidden="true" className="relative block h-[5px]">
            <svg className="absolute inset-0 h-full w-full overflow-visible" stroke="var(--border-strong)" strokeWidth={LINE.hair}>
              {DENSITY_RAMP.map((_, stop) =>
                stop === 0 || stop === intervals || 2 * stop === intervals ? null : (
                  <line key={stop} x1={percent(stop)} x2={percent(stop)} y1={0} y2={3} />
                ))}
            </svg>
            <span className="absolute left-0 top-0 h-[3px] w-px bg-muted-foreground" />
            <span className="absolute left-[calc(50%-1px)] top-0 h-[5px] w-0.5 bg-muted-foreground" />
            <span className="absolute right-0 top-0 h-[3px] w-px bg-muted-foreground" />
          </span>
          {/* Where the three names sit on the ramp: its ends and its zero. */}
          <span className="type-mono-meta grid grid-cols-3 text-[11px] leading-[14px] text-muted-foreground">
            <span>{ko ? "적음" : "fewer"}</span>
            <span className="text-center">{ko ? "같음" : "same"}</span>
            <span className="text-right">{ko ? "많음" : "more"}</span>
          </span>
        </span>
      </div>
    );
  }

  const name = SCENE_NAME[`${level}-${step}`];
  return name ? (
    <p className={`text-sm font-semibold leading-5 ${LEVEL_CHROME[level].text} ${className}`}>
      {ko ? name.ko : name.en}
    </p>
  ) : null;
}
