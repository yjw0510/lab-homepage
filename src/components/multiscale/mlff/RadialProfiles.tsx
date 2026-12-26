"use client";

import { LINE } from "@/lib/lineWeight";
import { arrowPath, AXIS, INVARIANT, Label, PAPER } from "./MlffMarks";
import type { PlacedAtom } from "./mlffTypes";

/** Element rows of the profile plot, top to bottom. */
export const PROFILE_ELEMENTS = ["C", "N", "O", "H"] as const;
export type ProfileElement = (typeof PROFILE_ELEMENTS)[number];

export const PROFILE_COLOR: Record<ProfileElement, string> = {
  C: "var(--sch-ink)",
  N: "var(--lv-dft)",
  O: "var(--lv-mlff)",
  H: INVARIANT,
};
const LABEL_COLOR: Record<ProfileElement, string> = {
  ...PROFILE_COLOR,
  N: "var(--lv-dft-text)",
  O: "var(--lv-mlff-text)",
};

/** Room under the profiles for the distance axis. */
const AXIS_ROOM = 26;
const PEAK_CLEARANCE = 11;

export const profileRowHeight = (height: number) => (height - AXIS_ROOM) / PROFILE_ELEMENTS.length;

/** One Gaussian of the neighbour distances per atom, and their sum per element: a description
 *  that does not change when the system moves, turns, or swaps atoms of one element. The width is
 *  chosen to keep neighbours apart in the drawing and is no trained model's setting. */
export function RadialProfiles({ neighbors, cutoff, width, height, side, active, label }: {
  neighbors: PlacedAtom[];
  cutoff: number;
  width: number;
  height: number;
  side: number;
  active: ProfileElement | null;
  label: string;
}) {
  const left = side + 20;
  const right = width - side - 10;
  const x = (distance: number) => left + ((right - left) * distance) / cutoff;
  const sigma = cutoff / 24;
  const gaussian = (center: number, u: number) => Math.exp(-0.5 * ((u - center) / sigma) ** 2);
  const sum = (distances: number[], u: number) => distances.reduce((total, d) => total + gaussian(d, u), 0);

  const rowHeight = profileRowHeight(height);
  const groups = PROFILE_ELEMENTS.map((element) =>
    neighbors.filter((atom) => atom.element === element).map(({ distance }) => distance));
  const samples = Array.from({ length: 181 }, (_, i) => (cutoff * i) / 180);
  const peak = Math.max(...groups.flatMap((group) => samples.map((u) => sum(group, u))));
  const unit = (rowHeight - PEAK_CLEARANCE) / peak;

  // Cubic Hermite segments with the true derivative at both ends, so the joints share a tangent.
  const curve = (distances: number[], base: number) => {
    const segments = 60;
    const du = cutoff / segments;
    const dx = (right - left) / (3 * segments);
    let path = "";
    let control = "";
    for (let i = 0; i <= segments; i += 1) {
      const u = i * du;
      const slope = distances.reduce((total, d) => total + (gaussian(d, u) * (d - u)) / (sigma * sigma), 0);
      const y = base - unit * sum(distances, u);
      const dy = (-unit * slope * du) / 3;
      path += i === 0 ? `M${x(u)},${y}` : `C${control},${x(u) - dx},${y - dy},${x(u)},${y}`;
      control = `${x(u) + dx},${y + dy}`;
    }
    return path;
  };

  const floor = rowHeight * PROFILE_ELEMENTS.length;
  return (
    <svg width={width} height={height} role="img" aria-label={label}>
      {[...Array.from({ length: Math.ceil(cutoff) }, (_, i) => i), cutoff].map((distance) => (
        <g key={distance}>
          <line x1={x(distance)} y1={5} x2={x(distance)} y2={floor + 3} stroke="var(--border)" strokeWidth={LINE.hair} />
          <Label x={x(distance)} y={floor + 16} size={11.5}>{distance}</Label>
        </g>
      ))}
      <Label x={side + 4} y={floor + 16}>Å</Label>
      {PROFILE_ELEMENTS.map((element, row) => {
        const base = rowHeight * (row + 1);
        const color = PROFILE_COLOR[element];
        const total = curve(groups[row], base);
        return (
          <g key={element} data-element={element} opacity={active && active !== element ? 0.38 : 1}>
            <Label x={side + 4} y={base - rowHeight / 2} size={13} weight={600} fill={LABEL_COLOR[element]}>{element}</Label>
            <line x1={left} y1={base + 0.5} x2={right} y2={base + 0.5} stroke={AXIS} strokeWidth={LINE.thin} opacity=".52" />
            {groups[row].map((distance) => (
              <g key={distance} fill="none" stroke={color}>
                <path d={curve([distance], base)} strokeWidth={LINE.hair} opacity=".58" />
                <line x1={x(distance)} y1={base + 4} x2={x(distance)} y2={base - unit} strokeWidth={LINE.thin} opacity=".7" />
              </g>
            ))}
            <path d={`${total}V${base}H${left}Z`} fill={color} opacity=".1" />
            <path d={total} fill="none" stroke={color} strokeWidth={LINE.strong} strokeLinecap="round" strokeLinejoin="round" />
            {groups[row].map((distance) => (
              <circle key={distance} cx={x(distance)} cy={base - unit} r={1.7} fill={PAPER} stroke={color} strokeWidth={LINE.thin} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/** Every atom of the arrangement sends one line into the total energy. */
export function EnergySum({ elements, fills, width, height, side }: {
  elements: string[];
  fills: Record<string, string>;
  width: number;
  height: number;
  side: number;
}) {
  const pitch = (width - 2 * side) / elements.length;
  const radius = Math.min(3, pitch * 0.36);
  const center = width / 2;
  const meet = height - 8;
  const top = 2 * radius + 1;
  const lineColor: Record<string, string> = { ...PROFILE_COLOR, C: AXIS };
  return (
    <svg width={width} height={height} aria-hidden="true">
      {elements.map((element, i) => {
        const x = side + (i + 0.5) * pitch;
        return (
          <g key={i}>
            <path
              d={`M${x},${top}C${x},${meet / 2},${center},${meet / 2},${center},${meet}`}
              fill="none"
              stroke={lineColor[element]}
              strokeWidth={LINE.hair}
              opacity=".66"
            />
            <circle cx={x} cy={radius + 1} r={radius} fill={fills[element]} stroke={AXIS} strokeWidth={LINE.hair} />
          </g>
        );
      })}
      <path d={arrowPath([center, height - 16], [center, height - 1], LINE.medium)} fill="var(--lv-mlff)" />
    </svg>
  );
}
