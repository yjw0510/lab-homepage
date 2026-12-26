"use client";

import { useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useMeasuredBox } from "../useMeasuredBox";
import { EQUIVARIANT, Formula, INVARIANT } from "./MlffMarks";
import { captionType, Panel, PanelArrow, PanelRow } from "./MlffPanelParts";
import { angleDegrees, mostPerpendicularOxygen } from "./mlffGeometry";
import type { StageLayout } from "./mlffLayout";
import type { Neighborhood, ViewMatrix } from "./mlffTypes";
import { cosineColumns, CosineRow, DistanceRow, ForceRoutes, routeColumns } from "./NeighborRows";
import { AngleZone, CutoffZone, ForceZone, neighborNumber, zoneProjection, type NeighborPair } from "./NeighborZones";

const COPY = {
  ko: {
    local: ["중심 원자와 이웃 원자", "이웃에 따라 달라지는 중심 원자의 에너지", "중심 원자의 에너지를 예측할 때 고려하는 이웃 원자"],
    reading: ["주변 환경의 표현", "이웃 원자의 위치로 만든 입력값", "이웃 원자의 위치에서 중심 원자의 에너지를 구하는 과정"],
    force: ["총에너지와 힘", "모든 원자의 기여를 더한 총에너지", "원자별 기여를 합쳐 총에너지와 힘을 얻는 과정"],
    sum: "합산",
    localFigure: "중심 원자와 이웃 범위 안의 원자",
    readingFigure: "이웃 범위 안의 모든 원자",
    forceFigure: "이웃 범위 안의 원자와 각 원자에 작용하는 힘",
    center: "중심 원자",
    range: "이웃 범위",
    contribution: "중심 원자의 에너지 기여",
    inputs: "원자 위치와 원소",
    everyAtom: "이웃 범위 안의 모든 원자",
    reads: "이웃 범위 안의 원자만 고려한다",
    cost: "그래서 계가 커져도 원자당 계산량은 같다",
    description: "대칭을 반영한 표현",
    invariant: "계를 옮기거나 돌려도, 같은 원소끼리 바꿔도 같은 에너지",
    equivariant: "계를 돌리면 힘의 방향도 함께 회전",
    gradient: "원자가 조금 움직일 때 총에너지가 얼마나 변하는지로 힘을 계산한다.",
  },
  en: {
    local: ["center atom and its neighbors", "the center atom's energy depends on its neighbors", "neighboring atoms used to predict the energy of the center atom"],
    reading: ["description of the neighbors", "inputs made from the positions of nearby atoms", "from the positions of neighboring atoms to the energy of the center atom"],
    force: ["total energy and forces", "sum of every atom's energy contribution", "combining atomic contributions to obtain total energy and forces"],
    sum: "sum",
    localFigure: "center atom and the atoms inside the neighbor range",
    readingFigure: "every atom inside the neighbor range",
    forceFigure: "the atoms inside the neighbor range and the force on each atom",
    center: "center atom",
    range: "neighbor range",
    contribution: "Energy contribution of the center atom",
    inputs: "Positions and elements",
    everyAtom: "every atom inside the neighbor range",
    reads: "The model uses only atoms inside the neighbor range",
    cost: "so the cost per atom stays the same as the system grows",
    description: "Symmetry-aware description",
    invariant: "same energy if the system moves or rotates, or if identical atoms swap",
    equivariant: "force directions rotate with the system",
    gradient: "The force on each atom comes from how the total energy changes when that atom moves.",
  },
};

const PHONE_ZONE = 250;
/** The lowest zone in which the balls of one water molecule can still be told apart. */
const MIN_ZONE = 124;

const ARROW_STEPS: Record<string, [row: number, column: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export function MlffInsidePage({ hood, view, layout, ko }: {
  hood: Neighborhood;
  view: ViewMatrix;
  layout: StageLayout;
  ko: boolean;
}) {
  const [selected, setSelected] = useState(0);
  // Null until the reader picks a second atom: the oxygen nearest a right angle stands in.
  const [second, setSecond] = useState<number | null>(null);
  const [zoneRef, zone] = useMeasuredBox<HTMLDivElement>({ width: 0, height: 0 });
  const matrixRef = useRef<HTMLDivElement>(null);

  const copy = COPY[ko ? "ko" : "en"];
  const { stacked, tight, small, width, side, pitch, grow } = layout;
  const type = captionType(layout);
  const count = hood.neighbors.length;
  const pair: NeighborPair = { selected, partner: second ?? mostPerpendicularOxygen(hood, selected) };
  const pick = (neighbor: number, partner: number | null = null) => {
    setSelected(neighbor);
    setSecond(partner);
  };

  const pickCell = (row: number) => (event: MouseEvent<HTMLButtonElement>) => {
    // A key press has no position. It keeps the partner of the row that is already chosen.
    if (event.detail === 0) return pick(row, row === selected ? pair.partner : null);
    const { step, left } = cosineColumns(count, width, pitch, side);
    const column = Math.floor((event.clientX - event.currentTarget.getBoundingClientRect().left - left) / step);
    pick(row, column >= 0 && column < count ? column : null);
  };
  const moveCell = (event: KeyboardEvent) => {
    const move = ARROW_STEPS[event.key];
    if (!move) return;
    event.preventDefault();
    const clamp = (k: number) => Math.max(0, Math.min(count - 1, k));
    const row = clamp(selected + move[0]);
    pick(row, clamp(pair.partner + move[1]));
    matrixRef.current?.querySelectorAll<HTMLButtonElement>("button")[row]?.focus({ preventScroll: true });
  };

  const zoneProps = { hood, pair, width, height: zone.height, side, onSelect: (k: number) => pick(k) };
  const zoneCell = (figure: ReactNode, measured = false) => (
    <div ref={measured ? zoneRef : undefined} className="relative" style={stacked ? { height: PHONE_ZONE } : undefined}>
      <div className="absolute inset-0">{zone.height > 0 ? figure : null}</div>
    </div>
  );
  const labelCell = (children: ReactNode) => (
    <div
      className="grid place-items-center text-center"
      style={{ padding: `${grow(2, 6)}px ${side}px ${grow(4, 8)}px`, minHeight: grow(26, 44) }}
    >
      {children}
    </div>
  );
  const keyCell = (children: ReactNode) => (
    <div
      className="relative grid place-items-center border-t border-border text-center text-[12px] leading-[18px] font-medium text-(--sch-ink)"
      style={{ margin: `0 ${side}px`, padding: `${grow(3, 6)}px 0`, minHeight: grow(25, 36) }}
    >
      {children}
    </div>
  );
  const footCell = (children: ReactNode) => (
    <div
      className={`border-t border-border text-center text-balance ${type.note}`}
      style={{ margin: `${grow(6, 10)}px ${side}px 0`, padding: `${grow(5, 10)}px 0 ${grow(7, 12)}px` }}
    >
      {children}
    </div>
  );
  const row = (k: number, props: { label: string; tabIndex?: number }) => ({
    type: "button" as const,
    "data-neighbor": k,
    "aria-pressed": k === selected,
    "aria-label": props.label,
    tabIndex: props.tabIndex,
    className: `block w-full focus-visible:relative focus-visible:z-10 focus-visible:[outline-offset:-2px] ${
      k === selected ? "bg-accent" : "hover:bg-muted"
    }`,
    style: { height: pitch },
  });
  const rowLabel = (k: number) =>
    `${hood.neighbors[k].element} ${neighborNumber(k)}, ${hood.neighbors[k].distance.toFixed(3)} Å`;
  const pairLabel = `${neighborNumber(pair.selected)}, ${neighborNumber(pair.partner)}, ${
    angleDegrees(hood.cosines[pair.selected][pair.partner]).toFixed(1)}°`;

  const arrowY = zoneProjection(hood, width, zone.height, side).y;
  const routes = routeColumns(width, pitch, side, tight);

  return (
    <PanelRow layout={layout} rows={`auto minmax(${MIN_ZONE}px, 1fr) auto auto auto auto`}>
      <Panel name="local-graph" tone="mlff" layout={layout} title={copy.local[0]} detail={copy.local[1]} label={copy.local[2]}>
        {zoneCell(<CutoffZone {...zoneProps} label={copy.localFigure} view={view} />, true)}
        {labelCell(
          <p className={`flex flex-wrap justify-center gap-x-3 ${type.figure}`}>
            <span className="whitespace-nowrap" style={{ color: EQUIVARIANT }} data-mlff-center-atom-label>
              {copy.center} {hood.center.element}
            </span>
            <span className="whitespace-nowrap" style={{ color: INVARIANT }} data-mlff-cutoff-label>
              {copy.range} {hood.cutoff} Å
            </span>
          </p>,
        )}
        {keyCell(
          <p>
            {copy.inputs}{" "}
            <span className="ml-1.5 whitespace-nowrap"><Formula name="distance" px={16} /> Å</span>
          </p>,
        )}
        <div>
          {hood.neighbors.map((atom, k) => (
            <button key={atom.index} {...row(k, { label: rowLabel(k) })} onClick={() => pick(k)}>
              <DistanceRow atom={atom} index={k} cutoff={hood.cutoff} width={width} height={pitch} side={side} />
            </button>
          ))}
        </div>
        {footCell(
          <>
            <p className={type.lead}>{copy.reads}</p>
            <p className="mt-0.5">{copy.cost}</p>
          </>,
        )}
      </Panel>

      <PanelArrow layout={layout} y={arrowY} />

      <Panel name="interaction" tone="mlff" layout={layout} title={copy.reading[0]} detail={copy.reading[1]} label={copy.reading[2]}>
        {zoneCell(<AngleZone {...zoneProps} label={copy.readingFigure} />)}
        {labelCell(
          <p className={type.figure}>
            {copy.contribution}{" "}
            <span className="ml-1.5"><Formula name="atomEnergy" px={18} /></span>
          </p>,
        )}
        {keyCell(
          <p>
            {copy.everyAtom}{" "}
            <span className="ml-1.5 whitespace-nowrap">
              <span style={{ color: EQUIVARIANT }}>−1</span>
              <span className="mx-2.5"><Formula name="cosine" px={16} /></span>
              <span style={{ color: INVARIANT }}>+1</span>
            </span>
          </p>,
        )}
        <div ref={matrixRef} onKeyDown={moveCell}>
          {hood.cosines.map((cosines, k) => (
            <button
              key={k}
              {...row(k, { label: k === selected ? pairLabel : rowLabel(k), tabIndex: k === selected ? 0 : -1 })}
              aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
              onClick={pickCell(k)}
            >
              <CosineRow cosines={cosines} width={width} height={pitch} side={side} marked={k === selected ? pair.partner : null} />
            </button>
          ))}
        </div>
        {footCell(
          <>
            <p className={type.lead}>{copy.description}</p>
            <p className="mt-0.5" style={{ color: INVARIANT }}>{copy.invariant}</p>
            <p style={{ color: EQUIVARIANT }}>{copy.equivariant}</p>
          </>,
        )}
      </Panel>

      <PanelArrow layout={layout} y={arrowY} label={copy.sum} />

      <Panel name="energy-force" tone="mlff" layout={layout} title={copy.force[0]} detail={copy.force[1]} label={copy.force[2]}>
        {zoneCell(<ForceZone {...zoneProps} label={copy.forceFigure} tight={tight} />)}
        {labelCell(<Formula name={layout.small ? "sumInline" : "sum"} px={layout.small ? 18 : 21} />)}
        {keyCell(
          ([["direction", routes.dialX], ["distance", (routes.axisStart + routes.axisEnd) / 2]] as const).map(([name, x]) => (
            <span
              key={name}
              className="absolute bottom-1 -translate-x-1/2 leading-none"
              style={{ left: x - side }}
            >
              <Formula name={name} px={16} />
            </span>
          )),
        )}
        <div className="relative">
          {hood.neighbors.map((atom, k) => (
            <button key={atom.index} {...row(k, { label: rowLabel(k), tabIndex: -1 })} onClick={() => pick(k)} />
          ))}
          <ForceRoutes hood={hood} pair={pair} width={width} pitch={pitch} side={side} tight={tight} />
        </div>
        {footCell(
          <>
            <div className="flex items-center justify-center" style={{ height: grow(24, 32) }}>
              <Formula name="gradient" px={small ? 18 : 21} />
            </div>
            <p>{copy.gradient}</p>
          </>,
        )}
      </Panel>
    </PanelRow>
  );
}
