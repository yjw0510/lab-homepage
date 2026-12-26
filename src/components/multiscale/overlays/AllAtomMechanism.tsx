"use client";

import { type AllAtomForceFieldTerm, forceFieldTermFamily } from "../allatom/allAtomConfig";
import { FORCE_TERMS } from "../forceTerms";
import { MechanismHeader, MechanismPanel } from "../MechanismPanel";
import { MULTISCALE_PANEL, MULTISCALE_TYPE } from "../visualRules";

/**
 * The force-field step's term picker. The observables step has no band, because the rail's
 * coordination histogram is that step's measurement.
 */
export interface AllAtomMechanismProps {
  lang: string;
  isMobile?: boolean;
  activeTerm?: AllAtomForceFieldTerm | null;
  onTermChange?: (term: AllAtomForceFieldTerm) => void;
}

// The step's prose says that bond changes need a reactive model, so the band only names the five
// cells below it.
const COPY = {
  en: {
    title: "Interactions in a classical force field",
  },
  ko: {
    title: "고전 역장의 상호작용",
  },
};

/**
 * The five terms as one strip of cells and what the chosen one does. The three that hold a
 * molecule's shape and the two that act between atoms take a row each, and all five share one row
 * once the longest English name fits in a fifth of the width.
 */
function ForceFieldTerms({
  ko,
  activeTerm,
  onTermChange,
}: {
  ko: boolean;
  activeTerm: AllAtomForceFieldTerm;
  onTermChange?: (term: AllAtomForceFieldTerm) => void;
}) {
  const lang = ko ? "ko" : "en";
  const terms = Object.keys(FORCE_TERMS) as AllAtomForceFieldTerm[];
  return (
    <div className="@container">
      <div className="grid grid-cols-6 @2xl:grid-cols-10" role="tablist" aria-label={ko ? "고전 역장의 상호작용" : "interactions in a classical force field"}>
        {terms.map((term) => {
          const item = FORCE_TERMS[term];
          const selected = activeTerm === term;
          return (
            <button
              key={term}
              type="button"
              role="tab"
              aria-selected={selected}
              // Without a separator the two spans below are read out as one word.
              aria-label={`${item.label[lang]}, ${item.family[lang]}`}
              onMouseEnter={() => onTermChange?.(term)}
              onFocus={() => onTermChange?.(term)}
              onClick={() => onTermChange?.(term)}
              // The 2px rule of the chosen cell grows upward, so every cell's rule ends on one line.
              // Focus draws its own ring on that line instead.
              className={`relative grid min-h-12 content-center justify-items-center px-1 py-1.5 text-center text-sm leading-5 transition-colors after:absolute after:inset-x-0 after:bottom-0 focus-visible:after:hidden -outline-offset-2! @2xl:col-span-2 ${
                forceFieldTermFamily(term) === "bonded" ? "col-span-2" : "col-span-3"
              } ${
                selected
                  ? "bg-lv-aa-wash font-semibold text-lv-aa after:h-0.5 after:bg-lv-aa"
                  : "font-medium text-muted-foreground after:h-px after:bg-border"
              }`}
            >
              <span>{item.label[lang]}</span>
              <span className="type-mono-meta text-[11px] leading-4">{item.family[lang]}</span>
            </button>
          );
        })}
      </div>
      {/* All five sentences share one cell, so the tallest sets the height and choosing a term
          moves nothing below. */}
      <div className="grid px-5 py-3 text-sm font-medium leading-5 text-foreground">
        {terms.map((term) => (
          <p key={term} className={`col-start-1 row-start-1 self-center ${term === activeTerm ? "" : "invisible"}`}>
            {FORCE_TERMS[term].meaning[lang]}
          </p>
        ))}
      </div>
    </div>
  );
}

export function AllAtomMechanism({
  lang,
  isMobile = false,
  activeTerm = "Ubond",
  onTermChange,
}: AllAtomMechanismProps) {
  const ko = lang.toLowerCase().startsWith("ko");
  const copy = COPY[ko ? "ko" : "en"];

  return (
    <div className={`allatom-mechanism z-[3] ${isMobile ? "relative" : "pointer-events-none absolute inset-0"}`}>
      <MechanismPanel
        className={`pointer-events-auto overflow-hidden ${
          isMobile ? MULTISCALE_PANEL.mobileBand : MULTISCALE_PANEL.desktopOverlay
        }`}
      >
        <MechanismHeader
          tone="amber"
          title={copy.title}
          aside={
            <span className={MULTISCALE_TYPE.metadata}>
              {ko ? "전원자 MD" : "ALL-ATOM MD"}
            </span>
          }
        />
        <ForceFieldTerms ko={ko} activeTerm={activeTerm ?? "Ubond"} onTermChange={onTermChange} />
      </MechanismPanel>
    </div>
  );
}
