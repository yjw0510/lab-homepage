"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LINE } from "@/lib/lineWeight";
import type { AllAtomForceFieldTerm } from "./allatom/allAtomPagePolicy";
import { ELECTROLYTE_JSON_PATH, type ElectrolyteTopology } from "./allatom/electrolyteData";
import { cachedJson } from "./dna/assetCache";
import type { DNAManifest } from "./dna/types";
import { FORCE_TERMS } from "./forceTerms";
import { LEVEL_CHROME } from "./levelChrome";
import type { StepConfig } from "./levelData";
import type { DftOutputMode } from "./overlays/DftMechanism";
import { localized, stepNumeral } from "./pinnedStep";
import { BANDS } from "./plots/AllAtomCoordinationPlot";
import type { LevelConfig } from "./scrollState";
import { useMeasuredBox } from "./useMeasuredBox";

const SURFACES: Array<{ id: DftOutputMode; en: string; ko: string }> = [
  { id: "density", en: "Electron density", ko: "전자 밀도" },
  { id: "homo", en: "HOMO", ko: "HOMO" },
  { id: "lumo", en: "LUMO", ko: "LUMO" },
];

/** A data file of the scene above, null until it arrives. A failed one leaves its readings out. */
function useJson<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let active = true;
    cachedJson<T>(url)
      .then((next) => {
        if (active) setData(next);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [url]);
  return data;
}

const count = (value: number) => value.toLocaleString("en-US");

interface PanelProps {
  level: LevelConfig;
  lang: string;
}

/** What the scene holds, on the level's wash, then its controls or readings. The wash is a quarter
 *  of the stage, three columns of the frame's twelve cut again by the stage's two thirds. A phone
 *  has no room beside the controls, and its title sits right above. */
function Dock({ level, info, title, children }: { level: LevelConfig; info: string; title: string; children: ReactNode }) {
  const chrome = LEVEL_CHROME[level.id];
  return (
    <div className="grid min-[900px]:grid-cols-[25%_minmax(0,1fr)]">
      <div className={`hidden flex-col justify-center gap-1.5 px-6 min-[900px]:flex ${chrome.wash} ${chrome.text}`}>
        <span className="type-mono-meta text-xs leading-5">{info}</span>
        <span className="text-base font-semibold leading-6">{title}</span>
      </div>
      <div className={`grid min-w-0 ${chrome.line} min-[900px]:border-l`}>{children}</div>
    </div>
  );
}

/** One of a row of choices. The row shares one 1px line and the choice thickens its part of it. */
function Choice({
  level,
  selected,
  onSelect,
  label,
  className = "",
  children,
}: {
  level: LevelConfig;
  selected: boolean;
  onSelect: () => void;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const chrome = LEVEL_CHROME[level.id];
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onSelect}
      className={`relative flex h-12 items-center justify-center px-1 text-sm transition-colors focus-visible:outline-offset-[-4px]! ${
        selected
          ? `${chrome.wash} ${chrome.text} font-semibold`
          : "font-medium text-muted-foreground hover:bg-lv-meso-wash hover:text-foreground"
      } ${className}`}
    >
      {children}
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 bottom-0 ${selected ? `h-0.5 ${chrome.mark}` : "h-px bg-border"}`}
      />
    </button>
  );
}

function SurfacePicker({
  level,
  lang,
  mode,
  onModeChange,
}: PanelProps & { mode: DftOutputMode; onModeChange: (mode: DftOutputMode) => void }) {
  const ko = lang === "ko";
  const molecule = useJson<{ atoms: unknown[] }>("/data/multiscale/dft/molecule.json");
  const atoms = molecule ? (ko ? `원자 ${molecule.atoms.length}개` : `${molecule.atoms.length} atoms`) : "";
  const title = ko ? "표시할 전자 밀도 또는 오비탈" : "Density or orbital to show";
  return (
    <Dock level={level} info="PO-T2T" title={atoms}>
      <div className="grid grid-rows-[3rem_3rem] min-[900px]:grid-rows-2">
        <p className="flex items-center px-4 text-sm font-semibold min-[900px]:px-[23px] min-[900px]:pt-1">{title}</p>
        <div role="group" aria-label={title} className="grid h-12 grid-cols-3" data-testid="dft-output-selector">
          {SURFACES.map((surface) => (
            <Choice key={surface.id} level={level} selected={mode === surface.id} onSelect={() => onModeChange(surface.id)}>
              {localized(surface, lang)}
            </Choice>
          ))}
        </div>
      </div>
    </Dock>
  );
}

function SourceList({ level, lang, config }: PanelProps & { config: StepConfig }) {
  const ko = lang === "ko";
  return (
    <Dock level={level} info={ko ? "그림 설명" : "About this figure"} title={ko ? "머신러닝 역장" : "MLFF"}>
      <ol className="flex flex-col justify-center gap-2 px-4 min-[900px]:px-[23px]">
        {config.visualLayers.map((layer, index) => (
          <li key={layer.label.en} className="flex text-sm font-medium leading-5">
            <span className={`type-mono-meta w-9 shrink-0 text-xs leading-5 ${LEVEL_CHROME[level.id].text}`}>
              {stepNumeral(index + 1)}
            </span>
            <span className="break-keep">{localized(layer.label, lang)}</span>
          </li>
        ))}
      </ol>
    </Dock>
  );
}

/** Five in a row where the longest name fits a fifth of the panel, otherwise the three terms of the
 *  molecule's shape over the two of its contacts. */
const TERM_ROW = {
  ko: { five: "@min-[23.5rem]:grid-cols-5", one: "@min-[23.5rem]:col-span-1" },
  en: { five: "@min-[42.5rem]:grid-cols-5", one: "@min-[42.5rem]:col-span-1" },
};

function ForceTermPicker({
  level,
  lang,
  term,
  onTermChange,
}: PanelProps & { term: AllAtomForceFieldTerm; onTermChange: (term: AllAtomForceFieldTerm) => void }) {
  const ko = lang === "ko";
  const row = TERM_ROW[ko ? "ko" : "en"];
  const terms = Object.keys(FORCE_TERMS) as AllAtomForceFieldTerm[];
  return (
    <Dock level={level} info={ko ? "고전 역장" : "Force field"} title={ko ? "다섯 항" : "Five terms"}>
      <div className="@container flex flex-col">
        <div role="group" aria-label={ko ? "고전 역장의 상호작용" : "Molecular interaction terms"} className={`grid grid-cols-6 ${row.five}`}>
          {terms.map((id, index) => (
            <Choice
              key={id}
              level={level}
              selected={id === term}
              onSelect={() => onTermChange(id)}
              label={`${localized(FORCE_TERMS[id].label, lang)}, ${localized(FORCE_TERMS[id].family, lang)}`}
              className={`${index < 3 ? "col-span-2" : "col-span-3"} ${row.one}`}
            >
              {localized(FORCE_TERMS[id].label, lang)}
            </Choice>
          ))}
        </div>
        {/* All five sentences share one cell, so the longest one sets the panel's height and picking
            a shorter one moves nothing. */}
        <div aria-live="polite" className="grid flex-1 items-center px-4 py-3 min-[900px]:px-[23px]">
          {terms.map((id) => (
            <p key={id} className={`col-start-1 row-start-1 break-keep text-sm font-medium leading-5 ${id === term ? "" : "invisible"}`}>
              {localized(FORCE_TERMS[id].meaning, lang)}
            </p>
          ))}
        </div>
      </div>
    </Dock>
  );
}

/** Heights in the coordination panel: the band, the shoulder of the leaders and their feet. */
const BAND = { top: 40, height: 12, shoulder: 62, foot: 72 };

function CoordinationShare({ level, lang }: PanelProps) {
  const ko = lang === "ko";
  const topology = useJson<ElectrolyteTopology>(ELECTROLYTE_JSON_PATH);
  const [ref, box] = useMeasuredBox<HTMLDivElement>({ width: 672, height: BAND.foot });
  const data = topology?.coordination;
  const total = data?.ionFrames ?? 0;

  const shares = BANDS.map(({ max }, index) => {
    const above = index ? BANDS[index - 1].max : -Infinity;
    const frames = (data?.histogram ?? []).reduce(
      (sum, value, oxygens) => (oxygens > above && oxygens <= max ? sum + value : sum), 0);
    return total ? frames / total : 0;
  });
  const edges = [0];
  for (const share of shares) edges.push(edges[edges.length - 1] + share);
  const x = (share: number) => Math.round(share * box.width);

  const ions = topology?.lithium.length;
  return (
    <Dock
      level={level}
      info={ko ? "주변 산소 수" : "O neighbors"}
      title={ions ? (ko ? `리튬 이온 ${ions}개` : `${ions} Li⁺ ions`) : ""}
    >
      <div className="relative min-h-24 px-4 min-[900px]:px-[23px]">
        {data ? (
          <p className="type-mono-meta flex justify-between pt-3.5 text-xs leading-5 text-muted-foreground">
            <span className={`text-[13px] ${LEVEL_CHROME[level.id].text}`}>
              {ko ? "평균" : "Mean"} {data.mean.toFixed(2)}
            </span>
            <span>{count(total)}{ko ? "회 관측" : " observations"}</span>
          </p>
        ) : null}
        <div ref={ref} className="absolute inset-x-4 top-0 min-[900px]:inset-x-[23px]" style={{ height: BAND.foot }}>
          {data ? (
            <svg className="h-full w-full overflow-visible" aria-hidden="true">
              {BANDS.map((band, index) => {
                const from = x(edges[index]);
                const to = x(edges[index + 1]);
                // From the middle of the band's own segment to the middle of its name's column.
                const start = Math.floor((from + to) / 2) + 0.5;
                const end = Math.floor(((index + 0.5) * box.width) / BANDS.length) + 0.5;
                return (
                  <g key={band.name}>
                    <rect x={from} y={BAND.top} width={to - from} height={BAND.height} fill={band.color} />
                    <path d={`M${start} ${BAND.top + BAND.height}V${BAND.shoulder - 0.5}H${end}V${BAND.foot}`}
                          fill="none" stroke="var(--muted-foreground)" strokeWidth={LINE.thin} />
                  </g>
                );
              })}
            </svg>
          ) : null}
        </div>
        <dl className="absolute inset-x-4 top-[78px] grid grid-cols-3 text-center text-[13px] font-medium leading-5 min-[900px]:inset-x-[23px]">
          {data ? BANDS.map((band, index) => (
            <div key={band.name} className="flex justify-center gap-2 tabular-nums">
              <dt>{band.name}</dt>
              <dd>{(100 * shares[index]).toFixed(1)}%</dd>
            </div>
          )) : null}
        </dl>
      </div>
    </Dock>
  );
}

function Counts({ level, entries }: { level: LevelConfig; entries: { value?: number; name: string }[] }) {
  return (
    <dl className="grid grid-cols-3">
      {entries.map(({ value, name }, index) => (
        <div key={name} className="relative flex flex-col items-center justify-center gap-2">
          {index ? <span aria-hidden="true" className="absolute inset-y-6 left-0 w-px bg-border" /> : null}
          <dt className="type-mono-meta text-[11px] leading-4 text-muted-foreground">{name}</dt>
          <dd className={`type-quiet h-8 text-[1.75rem] leading-8 ${LEVEL_CHROME[level.id].text}`}>
            {value === undefined ? "" : count(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function MappingCounts({ level, lang }: PanelProps) {
  const ko = lang === "ko";
  const manifest = useJson<DNAManifest>("/data/dna/manifest.json");
  const mapping = useJson<{ monomerMap: unknown[] }>("/data/dna/cg/mapping.json");
  // One bead stands for one base pair, so both are the length of the map.
  const pairs = mapping?.monomerMap.length;
  return (
    <Dock
      level={level}
      info={ko ? "원자와 비드" : "Atoms and beads"}
      title={pairs ? (ko ? `${pairs}염기쌍` : `${pairs} base pairs`) : ""}
    >
      <Counts
        level={level}
        entries={[
          { value: manifest?.assets.aa_positions?.shape[0], name: ko ? "원자" : "Atoms" },
          { value: pairs, name: ko ? "염기쌍" : "Base pairs" },
          { value: pairs, name: ko ? "비드" : "Beads" },
        ]}
      />
    </Dock>
  );
}

function ChainCounts({ level, lang }: PanelProps) {
  const ko = lang === "ko";
  const system = useJson<DNAManifest>("/data/dna/manifest.json")?.system;
  const chains = system?.chain_count;
  const beads = system?.beads_per_chain;
  return (
    <Dock
      level={level}
      info={ko ? "비드 사슬" : "Bead chains"}
      title={chains ? (ko ? `${chains}개` : `${chains} chains`) : ""}
    >
      <Counts
        level={level}
        entries={[
          { value: chains, name: ko ? "사슬" : "Chains" },
          { value: beads, name: ko ? "사슬당 비드" : "Beads per chain" },
          { value: chains && beads ? chains * beads : undefined, name: ko ? "전체 비드" : "All beads" },
        ]}
      />
    </Dock>
  );
}

/** The panel under the scene: what the scene is made of, and the control or the reading that goes
 *  with it. The density updates bring their own (`DftScfSlider`), handed in as `scfStrip`. */
export function SceneDeck({
  level,
  config,
  lang,
  scfStrip,
  dftOutputMode,
  onDftOutputModeChange,
  activeTerm,
  onTermChange,
}: PanelProps & {
  config: StepConfig;
  scfStrip: ReactNode;
  dftOutputMode: DftOutputMode;
  onDftOutputModeChange: (mode: DftOutputMode) => void;
  activeTerm: AllAtomForceFieldTerm;
  onTermChange: (term: AllAtomForceFieldTerm) => void;
}) {
  const panel = { level, lang };
  const content = () => {
    switch (config.sceneKey) {
      case "D4_scf":
        return scfStrip;
      case "D6_outputs":
        return <SurfacePicker {...panel} mode={dftOutputMode} onModeChange={onDftOutputModeChange} />;
      case "A3_forcefield":
        return <ForceTermPicker {...panel} term={activeTerm} onTermChange={onTermChange} />;
      case "A6_observables":
        return <CoordinationShare {...panel} />;
      case "M2_mapping":
        return <MappingCounts {...panel} />;
      case "M5_collective":
        return <ChainCounts {...panel} />;
      default:
        return <SourceList {...panel} config={config} />;
    }
  };
  const height =
    config.sceneKey === "D4_scf"
      ? "min-h-[188px] min-[900px]:min-h-[152px]"
      : config.sceneKey === "D6_outputs" || config.sceneKey === "A3_forcefield"
        ? "min-[900px]:min-h-[120px]"
        : "min-h-28 min-[900px]:min-h-[120px]";

  return (
    <section
      id={config.sceneKey === "D4_scf" ? "multiscale-scf-control" : undefined}
      aria-label={lang === "ko" ? "장면의 측정값과 조작" : "Readings and controls"}
      className={`grid min-w-0 border-t border-border-strong bg-surface-raised ${height}`}
    >
      {content()}
    </section>
  );
}
