"use client";

import "katex/dist/katex.min.css";
import { D4Scf } from "./dft/D4Scf";
import { D6Outputs } from "./dft/D6Outputs";
import type { DftSceneKey } from "./dft/DftMechanismContext";

export type { DftMechanismData, DftOutputMode, DftSceneKey } from "./dft/DftMechanismContext";
export { DftMechanismDataProvider } from "./dft/DftMechanismContext";

const SCENE_ARIA: Record<DftSceneKey, { en: string; ko: string }> = {
  D4_scf: {
    en: "Repeated calculation of the electron density, with the energy change at each update.",
    ko: "전자 밀도를 반복해서 계산하는 과정과 그때의 에너지 변화.",
  },
  D6_outputs: {
    en: "Calculated electron density, HOMO, and LUMO.",
    ko: "계산으로 얻은 전자 밀도와 HOMO, LUMO.",
  },
};

export function DftMechanism({
  sceneKey,
  lang,
  reducedMotion = false,
  isMobile = false,
}: {
  sceneKey: DftSceneKey;
  lang: string;
  reducedMotion?: boolean;
  isMobile?: boolean;
}) {
  const aria = SCENE_ARIA[sceneKey]?.[lang === "ko" ? "ko" : "en"] ?? "";

  return (
    <div
      key={sceneKey}
      className={`dft-mechanism z-[2] ${isMobile ? "relative" : "pointer-events-none absolute inset-0 overflow-hidden"} ${
        reducedMotion ? "dft-reduced" : ""
      }`}
      role="img"
      aria-label={aria}
    >
      {sceneKey === "D4_scf" ? <D4Scf lang={lang} isMobile={isMobile} /> : null}
      {sceneKey === "D6_outputs" ? <D6Outputs lang={lang} isMobile={isMobile} /> : null}

      <style>{`
        .dft-mechanism .dft-enter {
          animation: dft-mechanism-enter 520ms var(--ease-ledger) both;
        }
        .dft-mechanism .dft-math .katex {
          font-size: 1em;
        }
        .dft-mechanism .dft-math .katex-display {
          margin: 0;
        }
        @keyframes dft-mechanism-enter {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .dft-mechanism.dft-reduced *,
        .dft-mechanism.dft-reduced *::before,
        .dft-mechanism.dft-reduced *::after {
          animation: none !important;
        }
        @media (prefers-reduced-motion: reduce) {
          .dft-mechanism *,
          .dft-mechanism *::before,
          .dft-mechanism *::after {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
