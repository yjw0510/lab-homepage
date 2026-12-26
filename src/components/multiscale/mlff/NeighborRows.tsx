"use client";

import { LINE } from "@/lib/lineWeight";
import { arrowPath, AXIS, EQUIVARIANT, Formula, INVARIANT, Label, PAPER } from "./MlffMarks";
import type { Neighborhood, PlacedAtom } from "./mlffTypes";
import { neighborNumber, type NeighborPair } from "./NeighborZones";

/** Width of the number and element that open a row. */
const ROW_LABEL = 32;

function RowLabel({ atom, index, side, y }: { atom: PlacedAtom; index: number; side: number; y: number }) {
  return (
    <>
      <Label x={side} y={y} size={11.5} anchor="start">{neighborNumber(index)}</Label>
      <Label x={side + 17} y={y} weight={600} anchor="start" fill="var(--foreground)">{atom.element}</Label>
    </>
  );
}

export function DistanceRow({ atom, index, cutoff, width, height, side }: {
  atom: PlacedAtom;
  index: number;
  cutoff: number;
  width: number;
  height: number;
  side: number;
}) {
  const y = height / 2;
  const start = side + ROW_LABEL;
  const end = width - side - 46;
  const tip = start + ((end - start) * atom.distance) / cutoff;
  return (
    <svg className="block" width={width} height={height} aria-hidden="true">
      <RowLabel atom={atom} index={index} side={side} y={y} />
      <line x1={start} y1={y} x2={end} y2={y} stroke="var(--border)" strokeWidth={LINE.hair} />
      <line x1={start} y1={y} x2={tip} y2={y} stroke={INVARIANT} strokeWidth={LINE.strong} opacity=".88" />
      <circle cx={tip} cy={y} r={2.4} fill={PAPER} stroke={INVARIANT} strokeWidth={LINE.medium} />
      <Label x={width - side} y={y} anchor="end" fill="var(--foreground)">{atom.distance.toFixed(3)}</Label>
    </svg>
  );
}

/** One row of the table of cos θ. Colour gives the sign and strength the size. */
export function CosineRow({ cosines, width, height, side, marked }: {
  cosines: number[];
  width: number;
  height: number;
  side: number;
  /** Column of the chosen pair, when it lies in this row. */
  marked: number | null;
}) {
  const { step, left } = cosineColumns(cosines.length, width, height, side);
  return (
    <svg className="isolate block" width={width} height={height} aria-hidden="true">
      <rect x={left} width={cosines.length * step} height={height} fill={PAPER} />
      {cosines.map((cosine, column) => (
        <rect
          key={column}
          x={left + column * step + 0.5}
          y={0.5}
          width={step - 1}
          height={height - 1}
          fill={cosine > 0 ? INVARIANT : EQUIVARIANT}
          opacity={0.05 + 0.9 * Math.abs(cosine)}
          data-gram={column}
        />
      ))}
      {marked !== null ? (
        <g pointerEvents="none">
          <rect
            x={left + marked * step + 1}
            y={1}
            width={step - 2}
            height={height - 2}
            fill="none"
            stroke="var(--foreground)"
            strokeWidth={LINE.strong}
          />
          <circle
            cx={left + (marked + 0.5) * step}
            cy={height / 2}
            r={Math.min(2, step / 5)}
            fill={PAPER}
            stroke="var(--foreground)"
            strokeWidth={LINE.hair}
          />
        </g>
      ) : null}
    </svg>
  );
}

/** Square cells while the panel allows it. */
export function cosineColumns(count: number, width: number, pitch: number, side: number) {
  const step = Math.min(pitch, (width - 2 * side) / count);
  return { step, left: (width - count * step) / 2 };
}

/** Horizontal places in the force table, shared with the symbols that head its columns. */
export function routeColumns(width: number, pitch: number, side: number, tight: boolean) {
  const dial = Math.min(9, pitch / 2 - 1);
  const node = tight ? 11 : 13;
  const dialX = side + ROW_LABEL + 3 + dial;
  const axisStart = dialX + dial + (tight ? 7 : 10);
  const nodeX = width - side - node;
  return {
    dial,
    dialX,
    axisStart,
    axisEnd: axisStart + (nodeX - node - axisStart) * (tight ? 0.5 : 0.55),
    node,
    nodeX,
  };
}

/** From each neighbour's direction and distance to the energy, and from the energy to the force.
 *  A line says that the energy depends on that neighbour. It carries no size: the forces in the
 *  data come from a classical calculation and would read as a prediction of the model. */
export function ForceRoutes({ hood, pair, width, pitch, side, tight }: {
  hood: Neighborhood;
  pair: NeighborPair;
  width: number;
  pitch: number;
  side: number;
  tight: boolean;
}) {
  const height = pitch * hood.neighbors.length;
  const { dial, dialX, axisStart, axisEnd, node, nodeX } = routeColumns(width, pitch, side, tight);
  const nodeY = height / 2;
  const entryX = nodeX - node;
  // Down from the energy: its gradient, written into the line, then the force.
  const gradientY = nodeY + node + 13;
  const forceY = gradientY + 34;
  const rank = (k: number) => (k === pair.selected ? 2 : k === pair.partner ? 1 : 0);
  // The chosen routes are drawn last, over the others.
  const order = hood.neighbors.map((_, k) => k).sort((a, b) => rank(a) - rank(b));
  return (
    <>
      <svg className="pointer-events-none absolute inset-0 block" width={width} height={height} aria-hidden="true">
        {order.map((k) => {
          const atom = hood.neighbors[k];
          const y = (k + 0.5) * pitch;
          const tip = axisStart + ((axisEnd - axisStart) * atom.distance) / hood.cutoff;
          const bend = (entryX - tip) / 2;
          const color = [AXIS, EQUIVARIANT, INVARIANT][rank(k)];
          const weight = [LINE.hair, LINE.medium, LINE.strong][rank(k)];
          const needle: [number, number] = [
            dialX + (dial * atom.x) / atom.distance,
            y + (dial * atom.y) / atom.distance,
          ];
          return (
            <g key={atom.index} fill="none">
              <RowLabel atom={atom} index={k} side={side} y={y} />
              {/* The unit sphere in the view of the figures above: the needle is short when the
                  neighbour lies along the line of sight, and faint when it lies behind. */}
              <circle cx={dialX} cy={y} r={dial} stroke={AXIS} strokeWidth={LINE.hair} opacity=".55" />
              <g opacity={atom.z < 0 ? 0.5 : 1}>
                <line x1={dialX} y1={y} x2={needle[0]} y2={needle[1]} stroke={INVARIANT} strokeWidth={LINE.medium} />
                <circle cx={needle[0]} cy={needle[1]} r={1.6} fill={INVARIANT} />
              </g>
              <path
                d={`M${axisStart},${y}H${tip}C${tip + bend},${y},${entryX - bend},${nodeY},${entryX},${nodeY}`}
                stroke={color}
                strokeWidth={weight}
                strokeLinecap="round"
                opacity={rank(k) ? 1 : 0.75}
              />
              <circle cx={tip} cy={y} r={2.4} fill={PAPER} stroke={rank(k) ? color : INVARIANT} strokeWidth={LINE.medium} />
            </g>
          );
        })}
        <circle cx={nodeX} cy={nodeY} r={node} fill={PAPER} stroke="var(--lv-mlff)" strokeWidth={LINE.medium} />
        <line
          x1={nodeX}
          y1={nodeY + node}
          x2={nodeX}
          y2={gradientY - 8}
          stroke="var(--lv-mlff)"
          strokeWidth={LINE.medium}
        />
        <path d={arrowPath([nodeX, gradientY + 9], [nodeX, forceY - 9], LINE.medium)} fill="var(--lv-mlff)" />
      </svg>
      {([
        ["energy", nodeX, nodeY],
        ["negativeGradient", nodeX, gradientY],
        ["force", nodeX, forceY],
      ] as const).map(([name, x, y]) => (
        <span
          key={name}
          aria-hidden="true"
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 leading-none"
          style={{ left: x, top: y }}
        >
          <Formula name={name} px={name === "negativeGradient" ? 13 : 16} />
        </span>
      ))}
    </>
  );
}
