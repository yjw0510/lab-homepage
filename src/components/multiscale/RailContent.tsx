import type { ReactNode } from "react";
import { ConceptText } from "./ConceptText";
import { EnergyValue } from "./EnergyValue";
import { LEVEL_CHROME } from "./levelChrome";
import { PROVENANCE_KIND_LABEL, type StepConfig } from "./levelData";
import { localized } from "./pinnedStep";
import type { LevelId } from "./scrollState";

/** A block of the rail. The rule above it runs the rail's full width; its text keeps the margin. */
export function RailSection({
  role,
  line = "border-border",
  className = "pb-5 pt-4",
  children,
}: {
  /** Left out inside a block that carries the role itself. */
  role?: "frame" | "instrument" | "provenance";
  line?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section data-rail-role={role} className={`border-t px-4 min-[900px]:pl-[23px] min-[900px]:pr-6 ${line} ${className}`}>
      {children}
    </section>
  );
}

interface RailTextProps {
  levelId: LevelId;
  config: StepConfig;
  lang: string;
}

/** The prose, and on a level's first step the sentence to take from it, ruled in the level's line. */
export function RailBody({ levelId, config, lang, withTakeaway }: RailTextProps & { withTakeaway: boolean }) {
  const chrome = LEVEL_CHROME[levelId];
  return (
    // The reading floor of DESIGN.md §3a, on the element that sets the prose's line height.
    <div data-rail-role="body" className="min-h-[8lh] text-base leading-7">
      <RailSection className="py-5">
        <ConceptText
          text={localized(config.concept, lang)}
          className="max-w-[65ch] break-keep text-base leading-7 text-foreground"
        />
      </RailSection>
      {withTakeaway ? (
        <RailSection line={chrome.line}>
          <p className={`mb-2 text-sm font-bold leading-5 ${chrome.text}`}>
            {lang === "ko" ? "요점" : "Key point"}
          </p>
          <ConceptText
            text={localized(config.takeaway, lang)}
            className="break-keep text-base font-semibold leading-7 text-foreground"
          />
        </RailSection>
      ) : null}
    </div>
  );
}

/** Where the picture comes from. The kinds share one column, so every source name starts on the
 *  same line. */
export function RailProvenance({ levelId, config, lang }: RailTextProps) {
  return (
    <RailSection role="provenance" className="pb-6 pt-4">
      <h3 className="text-sm font-semibold leading-5 text-foreground">
        {lang === "ko" ? "그림 설명" : "About this figure"}
      </h3>
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2">
        {/* `mobileOnly` layers belong to panels that no composition draws. */}
        {config.visualLayers
          .filter((layer) => !layer.mobileOnly)
          .map((layer) => (
            <div key={layer.label.en} className="contents">
              <dt
                className={`type-mono-meta text-[11px] leading-[22px] ${
                  layer.kind === "TARGET NOT AVAILABLE" ? "text-primary" : LEVEL_CHROME[levelId].text
                }`}
              >
                {localized(PROVENANCE_KIND_LABEL[layer.kind], lang)}
              </dt>
              <dd className="break-keep text-sm leading-[22px] text-foreground">
                {localized(layer.label, lang)}
              </dd>
            </div>
          ))}
      </dl>
      <p className="mt-2 break-keep text-[13px] leading-5 text-muted-foreground">
        {localized(config.systemCaption, lang)}
      </p>
    </RailSection>
  );
}

/** The energy change at which the density run stops: the dashed line of the strip under the scene. */
export function ScfCriterion({ threshold, lang }: { threshold: number; lang: string }) {
  const ko = lang === "ko";
  return (
    <div className="mb-2 text-sm">
      <p className="mb-1 flex items-baseline gap-4 font-semibold leading-6 text-foreground">
        {ko ? "계산 종료 기준" : "Stopping threshold"}
        <EnergyValue energy={threshold} />
      </p>
      <p className="break-keep leading-[22px] text-muted-foreground">
        {ko
          ? "에너지 변화가 이 값보다 작아지면 계산을 멈춥니다."
          : "The calculation stops when the energy change falls below this value."}
      </p>
    </div>
  );
}
