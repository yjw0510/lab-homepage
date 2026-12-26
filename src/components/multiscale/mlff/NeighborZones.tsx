"use client";

import { LINE } from "@/lib/lineWeight";
import {
  arrowPath,
  AXIS,
  CutoffSphere,
  EQUIVARIANT,
  INVARIANT,
  Label,
  Molecule,
  PAPER,
} from "./MlffMarks";
import { angleArc, angleDegrees, clearestRadius } from "./mlffGeometry";
import type { Neighborhood, PlacedAtom, ViewMatrix } from "./mlffTypes";

/** The atoms the reader is looking at, as positions in `neighbors`. */
export interface NeighborPair {
  selected: number;
  partner: number;
}

interface ZoneProps {
  hood: Neighborhood;
  pair: NeighborPair;
  width: number;
  height: number;
  side: number;
  label: string;
  onSelect: (neighbor: number) => void;
}

/** Baseline shared by the two readings in the upper corners of a zone. */
const READING_Y = 14;
/** Width of the longer reading, "2.296 Å", and what the sphere leaves free around it. */
const READING_WIDTH = 46;
const READING_CLEARANCE = 4;
const READING_HALF_HEIGHT = 6;
/** The readings sit above the sphere, so its centre is lowered by this much. */
const CENTER_DROP = 5;
/** Drawn width of the neighbourhood in Å, force arrows included. */
const SPAN = 7.8;

export const neighborNumber = (index: number) => String(index + 1).padStart(2, "0");

/** One projection for all three zones, so an atom stands at the same place in each. */
export function zoneProjection({ cutoff }: Neighborhood, width: number, height: number, side: number) {
  const x = width / 2;
  const y = height / 2 + CENTER_DROP;
  const toReading = Math.hypot(
    Math.max(0, x - side - READING_WIDTH),
    Math.max(0, y - READING_Y - READING_HALF_HEIGHT),
  );
  const scale = Math.max(0, Math.min(
    (width - 24) / SPAN,
    (height - 22) / (2 * cutoff),
    (toReading - READING_CLEARANCE) / cutoff,
  ));
  return { x, y, scale, at: (atom: PlacedAtom): [number, number] => [x + scale * atom.x, y + scale * atom.y] };
}

type Projection = ReturnType<typeof zoneProjection>;

function SelectionRing({ atom, projection, partner = false }: {
  atom: PlacedAtom;
  projection: Projection;
  partner?: boolean;
}) {
  const [cx, cy] = projection.at(atom);
  return (
    <circle
      cx={cx}
      cy={cy}
      r={projection.scale * atom.radius + Math.min(3, projection.scale * 0.1)}
      fill="none"
      stroke={partner ? EQUIVARIANT : INVARIANT}
      strokeWidth={partner ? LINE.medium : LINE.strong}
    />
  );
}

/** Pointer targets over the balls. The rows below are the keyboard's way to the same choice. */
function AtomTargets({ hood, projection, onSelect }: {
  hood: Neighborhood;
  projection: Projection;
  onSelect: (neighbor: number) => void;
}) {
  return hood.neighbors.map((atom, k) => {
    const [cx, cy] = projection.at(atom);
    return (
      <g key={atom.index} data-neighbor-index={atom.index} data-distance-angstrom={atom.distance}>
        <circle
          cx={cx}
          cy={cy}
          r={projection.scale * atom.radius}
          fill="transparent"
          className="cursor-pointer"
          data-mlff-neighbor-anchor
          onClick={() => onSelect(k)}
        />
      </g>
    );
  });
}

export function CutoffZone({ hood, pair, width, height, side, label, onSelect, view }: ZoneProps & { view: ViewMatrix }) {
  const projection = zoneProjection(hood, width, height, side);
  const { x, y, scale } = projection;
  const selected = hood.neighbors[pair.selected];
  const [sx, sy] = projection.at(selected);
  const angle = clearestRadius(hood, Math.min(y, height - y) / scale);
  const onRadius = (distance: number, across = 0): [number, number] => [
    x + scale * distance * Math.cos(angle) - across * Math.sin(angle),
    y + scale * distance * Math.sin(angle) + across * Math.cos(angle),
  ];
  const [ex, ey] = onRadius(hood.cutoff);
  return (
    <svg
      className="overflow-visible"
      width={width}
      height={height}
      role="img"
      aria-label={label}
      data-mlff-projected-graph
      data-cutoff-angstrom={hood.cutoff}
      data-length-unit="angstrom"
      data-neighbor-count={hood.neighbors.length}
    >
      <CutoffSphere x={x} y={y} radius={hood.cutoff * scale} view={view} />
      <line x1={x} y1={y} x2={sx} y2={sy} stroke={INVARIANT} strokeWidth={LINE.medium} />
      {/* The cutoff radius, with one tick per Å. */}
      <g stroke={AXIS} strokeWidth={LINE.thin}>
        <line x1={x} y1={y} x2={ex} y2={ey} />
        {Array.from({ length: Math.ceil(hood.cutoff) - 1 }, (_, i) => {
          const [x1, y1] = onRadius(i + 1, -3);
          const [x2, y2] = onRadius(i + 1, 3);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
      </g>
      <circle cx={ex} cy={ey} r={2} fill={PAPER} stroke={INVARIANT} strokeWidth={LINE.medium} />
      <SelectionRing atom={selected} projection={projection} />
      <Molecule name="shell" x={x} y={y} scale={scale} />
      <Label x={side} y={READING_Y} weight={600} anchor="start" fill={INVARIANT}>
        {neighborNumber(pair.selected)} {selected.element}
      </Label>
      <Label x={width - side} y={READING_Y} weight={600} anchor="end" fill={INVARIANT}>
        {selected.distance.toFixed(3)} Å
      </Label>
      <circle cx={x} cy={y} r={scale * hood.center.radius} fill="none" data-mlff-center-anchor />
      <AtomTargets hood={hood} projection={projection} onSelect={onSelect} />
    </svg>
  );
}

export function AngleZone({ hood, pair, width, height, side, label, onSelect }: ZoneProps) {
  const projection = zoneProjection(hood, width, height, side);
  const { x, y, scale } = projection;
  const [selected, partner] = [hood.neighbors[pair.selected], hood.neighbors[pair.partner]];
  const cosine = hood.cosines[pair.selected][pair.partner];
  const arc = pair.selected === pair.partner
    ? null
    : angleArc(selected, partner, cosine).map(([ax, ay]) => `${x + scale * ax},${y + scale * ay}`).join("L");
  return (
    <svg className="overflow-visible" width={width} height={height} role="img" aria-label={label} data-mlff-message-overlay>
      {hood.neighbors.map((atom, k) => {
        const [ax, ay] = projection.at(atom);
        const chosen = k === pair.selected || k === pair.partner;
        return (
          <line
            key={atom.index}
            x1={ax}
            y1={ay}
            x2={x}
            y2={y}
            stroke={chosen ? INVARIANT : AXIS}
            strokeWidth={chosen ? LINE.medium : LINE.thin}
            strokeDasharray={chosen ? undefined : "3 3"}
            opacity={chosen ? 0.95 : 0.64}
            data-mlff-message-edge
          />
        );
      })}
      {arc ? (
        <>
          <SelectionRing atom={partner} projection={projection} partner />
          <path d={`M${x},${y}L${arc}Z`} fill={INVARIANT} opacity=".12" />
          <path d={`M${arc}`} fill="none" stroke={INVARIANT} strokeWidth={LINE.medium} strokeLinecap="round" />
        </>
      ) : null}
      <SelectionRing atom={selected} projection={projection} />
      <Molecule name="core" x={x} y={y} scale={scale} />
      <Label x={side} y={READING_Y} size={11.5} anchor="start">
        {neighborNumber(pair.selected)} · {neighborNumber(pair.partner)}
      </Label>
      <Label x={width - side} y={READING_Y} weight={600} anchor="end" fill={INVARIANT}>
        {angleDegrees(cosine).toFixed(1)}°
      </Label>
      <AtomTargets hood={hood} projection={projection} onSelect={onSelect} />
    </svg>
  );
}

export function ForceZone({ hood, pair, width, height, side, label, onSelect, tight }: ZoneProps & { tight: boolean }) {
  const projection = zoneProjection(hood, width, height, side);
  const { x, y, scale } = projection;
  const selected = hood.neighbors[pair.selected];
  const weight = tight ? LINE.medium : LINE.strong;
  // The head follows the molecule's scale, so that arrows keep their proportions in a small zone.
  const head = Math.min(3.75 * weight, 0.25 * scale);
  return (
    <svg className="overflow-visible" width={width} height={height} role="img" aria-label={label}>
      <Molecule name="core" x={x} y={y} scale={scale} />
      {[hood.center, ...hood.neighbors].map((atom) => {
        const { dx, dy, length } = atom.force;
        const [ax, ay] = projection.at(atom);
        const [from, to] = [scale * atom.radius, scale * (atom.radius + length)];
        return (
          <path
            key={atom.index}
            d={arrowPath([ax + from * dx, ay + from * dy], [ax + to * dx, ay + to * dy], weight, head)}
            fill={atom === selected ? INVARIANT : EQUIVARIANT}
            data-force={atom.index}
          />
        );
      })}
      <Label x={side} y={READING_Y} weight={600} anchor="start">{hood.center.element}</Label>
      <Label x={width - side} y={READING_Y} weight={600} anchor="end" fill={INVARIANT}>
        {neighborNumber(pair.selected)} {selected.element}
      </Label>
      <AtomTargets hood={hood} projection={projection} onSelect={onSelect} />
    </svg>
  );
}
