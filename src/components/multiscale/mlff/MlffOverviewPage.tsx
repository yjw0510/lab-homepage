"use client";

import { useState } from "react";
import { LINE } from "@/lib/lineWeight";
import { ELEMENT_HEX } from "../ballAndStick";
import { useMeasuredBox } from "../useMeasuredBox";
import { CutoffSphere, EQUIVARIANT, Formula, INVARIANT, Label, Molecule } from "./MlffMarks";
import { captionType, Panel, PanelArrow, PanelRow } from "./MlffPanelParts";
import { CENTER_CARBON, extent } from "./mlffGeometry";
import type { StageLayout } from "./mlffLayout";
import type { PlacedAtom, ViewMatrix } from "./mlffTypes";
import {
  EnergySum,
  PROFILE_COLOR,
  PROFILE_ELEMENTS,
  profileRowHeight,
  RadialProfiles,
  type ProfileElement,
} from "./RadialProfiles";
import { ReachChart, reachLayout, type Trace } from "./ReachChart";

const COPY = {
  ko: {
    dataset: ["양자 계산 자료", "원자 배치마다 계산한 에너지와 원자가 받는 힘", "양자 계산으로 만든 학습 자료"],
    model: ["머신러닝 역장", "중심 원자의 이웃", "머신러닝 역장"],
    reach: ["정확도와 계산 범위", "DFT보다 큰 계를 더 오래 계산하는 MLFF", "DFT, 머신러닝 역장, 고전 역장의 정확도와 계산 범위"],
    learn: "학습",
    use: "활용",
    arrangement: (n: number) => `원자 배치 ${n}`,
    neighbors: (element: string, count: number) => `${element} 이웃 ${count}개`,
    around: "중심 원자의 이웃",
    description: "대칭을 반영한 표현",
    invariance: "계를 옮기거나 돌려도 같은 에너지",
    sum: "원자별 에너지를 더한 총에너지",
    outputs: "시뮬레이션으로 얻는 구조, 움직임, 물성",
  },
  en: {
    dataset: ["quantum training data", "energy and atomic forces for each arrangement", "training data from quantum calculations"],
    model: ["machine-learning force field", "atoms around one atom", "machine-learning force field"],
    reach: ["accuracy, size, and time", "MLFFs simulate larger systems for longer than DFT can", "accuracy, system size, and simulation time of DFT, machine-learning force fields, and classical force fields"],
    learn: "learn",
    use: "use",
    arrangement: (n: number) => `arrangement ${n}`,
    neighbors: (element: string, count: number) => `${count} ${element} neighbors`,
    around: "atoms around one atom",
    description: "symmetry-aware description",
    invariance: "gives the same energy after moving or rotating the system",
    sum: "atomic energies add up to the total energy",
    outputs: "simulations give structures, motion, and properties",
  },
};

const PHONE_BODY = { dataset: 560, model: 610, reach: 560 };
/** The lowest body in which five molecules and four profiles are still legible. */
const MIN_BODY = { wide: 420, tight: 500 };

const twoDigits = (n: number) => String(n).padStart(2, "0");

export function MlffOverviewPage({ arrangements, cutoff, view, layout, ko }: {
  arrangements: PlacedAtom[][];
  cutoff: number;
  view: ViewMatrix;
  layout: StageLayout;
  ko: boolean;
}) {
  const [frame, setFrame] = useState(2);
  const [pinned, setPinned] = useState<ProfileElement | null>(null);
  const [pointed, setPointed] = useState<ProfileElement | null>(null);
  const [bodyRef, body] = useMeasuredBox<HTMLDivElement>({ width: 0, height: 0 });
  const [profileRef, profile] = useMeasuredBox<HTMLDivElement>({ width: 0, height: 0 });
  const [chartRef, chart] = useMeasuredBox<HTMLDivElement>({ width: 0, height: 0 });

  const copy = COPY[ko ? "ko" : "en"];
  const { stacked, tight, width, side, grow } = layout;
  const type = captionType(layout);
  const center = width / 2;
  const active = pointed ?? pinned;
  const atoms = arrangements[frame];
  const neighbors = atoms.filter(({ distance }) => distance > 0 && distance <= cutoff);

  // One scale for the five rows, the environment and the trace in the chart: the largest that
  // still clears the rows, the symbols beside a molecule and the learned model's range.
  const rowEdges = Array.from({ length: arrangements.length + 1 }, (_, i) =>
    Math.round((i * body.height) / arrangements.length));
  const all = arrangements.flat();
  const covered = { x: extent(all, "x"), y: extent(all, "y") };
  const tallest = Math.max(...arrangements.map((set) => extent(set, "y").size));
  const symbolLine = tight ? 26 : 0;
  const scale = Math.max(0, Math.min(
    (body.height / arrangements.length - grow(18, 24) - symbolLine) / tallest,
    (width - (tight ? 28 : 94)) / covered.x.size,
    (width - 2 * side - 44) / covered.x.size,
  ));
  const environment = Math.round(2 * cutoff * scale + grow(22, 44));
  const trace: Trace = {
    scale,
    width: scale * covered.x.size,
    height: scale * covered.y.size,
    middle: { x: covered.x.middle, y: covered.y.middle },
  };
  const entry = reachLayout(width, chart.height, trace, layout).entry;

  const minBody = tight ? MIN_BODY.tight : MIN_BODY.wide;
  const bodyStyle = (phoneHeight: number) => (stacked ? { height: phoneHeight } : undefined);
  const mark = (atom: PlacedAtom, x: number, y: number) => (
    <circle
      cx={x + scale * atom.x}
      cy={y + scale * atom.y}
      r={scale * atom.radius + 3}
      fill="none"
      stroke={EQUIVARIANT}
      strokeWidth={LINE.medium}
    />
  );

  return (
    <PanelRow layout={layout} rows={`auto minmax(${minBody}px, 1fr)`}>
      <Panel name="dataset" tone="dft" layout={layout} title={copy.dataset[0]} detail={copy.dataset[1]} label={copy.dataset[2]}>
        <div ref={bodyRef} className="relative" style={bodyStyle(PHONE_BODY.dataset)}>
          {scale > 0 ? arrangements.map((set, i) => {
            const height = rowEdges[i + 1] - rowEdges[i];
            const x = center - scale * extent(set, "x").middle;
            const y = (height - symbolLine) / 2 - scale * extent(set, "y").middle;
            const selected = i === frame;
            return (
              <button
                key={i}
                type="button"
                data-frame="dataset-row"
                data-frame-index={i}
                aria-pressed={selected}
                aria-label={copy.arrangement(i + 1)}
                onClick={() => setFrame(i)}
                className={`absolute inset-x-0 block focus-visible:z-10 focus-visible:[outline-offset:-2px] ${selected ? "bg-lv-dft-wash text-lv-dft-text" : "hover:bg-muted"}`}
                style={{ top: rowEdges[i], height }}
              >
                {i > 0 ? <span className="absolute top-0 h-px bg-border" style={{ left: side, right: side }} /> : null}
                <svg className="block" width={width} height={height} aria-hidden="true">
                  <Molecule name={`frame-${i + 1}`} x={x} y={y} scale={scale} />
                  {selected ? mark(set[CENTER_CARBON], x, y) : null}
                  <Label x={side + 8} y={tight ? height - 20 : height / 2} size={12.5} weight={600} fill="var(--lv-dft-text)">
                    {twoDigits(i + 1)}
                  </Label>
                </svg>
                <span
                  className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center ${tight ? "gap-3" : "flex-col gap-1.5"}`}
                  style={{ left: tight ? center : width - side - 14, top: tight ? height - 20 : height / 2 }}
                >
                  <Formula name="energy" px={16} />
                  <Formula name="force" px={16} />
                </span>
              </button>
            );
          }) : null}
        </div>
      </Panel>

      <PanelArrow
        layout={layout}
        y={entry}
        label={copy.learn}
        tone="dft"
        feeders={arrangements.map((_, i) => (rowEdges[i] + rowEdges[i + 1]) / 2)}
        selected={frame}
      />

      <Panel name="model" tone="mlff" layout={layout} title={copy.model[0]} detail={copy.model[1]} label={copy.model[2]}>
        <div className="relative" style={bodyStyle(PHONE_BODY.model)}>
          <div className="absolute inset-0 flex flex-col text-center" style={{ paddingBottom: grow(8, 14) }}>
            {scale > 0 ? (
              <svg className="shrink-0" width={width} height={environment} role="img" aria-label={copy.around}>
                <CutoffSphere x={center} y={environment / 2} radius={cutoff * scale} view={view} />
                {neighbors.filter(({ element }) => element === active).map((atom) => (
                  <circle
                    key={atom.index}
                    cx={center + scale * atom.x}
                    cy={environment / 2 + scale * atom.y}
                    r={scale * atom.radius + 2}
                    fill="none"
                    stroke={PROFILE_COLOR[atom.element as ProfileElement]}
                    strokeWidth={LINE.medium}
                  />
                ))}
                <Molecule name={`frame-${frame + 1}`} x={center} y={environment / 2} scale={scale} />
                {mark(atoms[CENTER_CARBON], center, environment / 2)}
                <Label x={side} y={15} weight={600} anchor="start" fill="var(--lv-dft-text)">{twoDigits(frame + 1)}</Label>
                <Label x={width - side} y={15} weight={600} anchor="end" fill={INVARIANT}>{cutoff} Å</Label>
              </svg>
            ) : null}
            <p className={type.lead} style={{ padding: `${grow(2, 4)}px ${side}px ${grow(4, 12)}px` }}>{copy.description}</p>
            <div ref={profileRef} className="relative min-h-0 flex-1">
              <div className="absolute inset-0">
                {profile.height > 0 ? (
                  <RadialProfiles
                    neighbors={neighbors}
                    cutoff={cutoff}
                    width={width}
                    height={profile.height}
                    side={side}
                    active={active}
                    label={copy.around}
                  />
                ) : null}
                {PROFILE_ELEMENTS.map((element, i) => (
                  <button
                    key={element}
                    type="button"
                    aria-pressed={pinned === element}
                    aria-label={copy.neighbors(element, neighbors.filter((atom) => atom.element === element).length)}
                    onClick={() => setPinned(pinned === element ? null : element)}
                    onPointerEnter={() => setPointed(element)}
                    onPointerLeave={() => setPointed(null)}
                    onFocus={() => setPointed(element)}
                    onBlur={() => setPointed(null)}
                    className={`absolute inset-x-0 focus-visible:[outline-offset:-2px] ${pinned === element ? "shadow-[inset_2px_0_var(--sch-descriptor-invariant)]" : ""}`}
                    style={{ top: i * profileRowHeight(profile.height), height: Math.max(0, profileRowHeight(profile.height)) }}
                  />
                ))}
              </div>
            </div>
            <p className={type.note} style={{ color: INVARIANT, padding: `${grow(4, 12)}px ${side}px ${grow(4, 10)}px` }}>
              {copy.invariance}
            </p>
            <div className="shrink-0">
              <EnergySum
                elements={atoms.map(({ element }) => element)}
                fills={ELEMENT_HEX}
                width={width}
                height={grow(38, 54)}
                side={side}
              />
            </div>
            <div className="flex shrink-0 items-center justify-center" style={{ height: grow(48, 62) }}>
              <Formula name="sum" px={layout.small ? 18 : 21} />
            </div>
            <p className={type.note} style={{ padding: `0 ${side}px` }}>{copy.sum}</p>
          </div>
        </div>
      </Panel>

      <PanelArrow layout={layout} y={entry} label={copy.use} />

      <Panel name="pes" tone="mlff" layout={layout} title={copy.reach[0]} detail={copy.reach[1]} label={copy.reach[2]}>
        <div className="relative" style={bodyStyle(PHONE_BODY.reach)}>
          <div className="absolute inset-0 flex flex-col">
            <div ref={chartRef} className="relative min-h-0 flex-1">
              <div className="absolute inset-0">
                {chart.height > 0 && scale > 0 ? (
                  <ReachChart
                    ko={ko}
                    width={width}
                    height={chart.height}
                    trace={trace}
                    layout={layout}
                    frame={frame}
                    frameCount={arrangements.length}
                  />
                ) : null}
              </div>
            </div>
            <p
              className={`border-t border-border text-center ${type.note}`}
              style={{ margin: `0 ${side}px`, padding: `${grow(7, 12)}px 0 ${grow(8, 14)}px` }}
            >
              {copy.outputs}
            </p>
          </div>
        </div>
      </Panel>
    </PanelRow>
  );
}
