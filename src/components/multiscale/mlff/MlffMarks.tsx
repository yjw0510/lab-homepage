"use client";

import "katex/dist/katex.min.css";
import { useId, type ComponentProps } from "react";
import katex from "katex";
import { withBasePath } from "@/lib/basePath";
import { LINE } from "@/lib/lineWeight";
import type { ViewMatrix } from "./mlffTypes";

export const INVARIANT = "var(--sch-descriptor-invariant)";
export const EQUIVARIANT = "var(--sch-descriptor-equivariant)";
export const AXIS = "var(--sch-muted)";
export const PAPER = "var(--card)";

const tex = (source: string, displayMode = false) =>
  katex.renderToString(source, { displayMode, throwOnError: true });

const FORMULAS = {
  energy: tex("E"),
  force: tex("\\mathbf F_i"),
  atomEnergy: tex("E_i"),
  sum: tex("E=\\sum_i E_i", true),
  sumInline: tex("E=\\textstyle\\sum_i E_i"),
  gradient: tex("\\mathbf F_i=-\\nabla_i E", true),
  negativeGradient: tex("-\\nabla_i"),
  distance: tex("r_{ij}"),
  direction: tex("\\hat{\\mathbf r}_{ij}"),
  cosine: tex("\\cos \\theta_{jik}"),
};

/** katex.css sets its box to this multiple of the text around it. */
const KATEX_EM = 1.21;

/** `px` is the size the symbols are drawn at. */
export function Formula({ name, px }: { name: keyof typeof FORMULAS; px: number }) {
  return (
    <span
      className="inline-block whitespace-nowrap leading-none [&_.katex-display]:m-0!"
      style={{ fontSize: px / KATEX_EM }}
      dangerouslySetInnerHTML={{ __html: FORMULAS[name] }}
    />
  );
}

/** Text centred on (x, y) vertically, so a label shares the axis of the mark beside it. */
export function Label({ size = 12, weight = 500, fill = AXIS, anchor = "middle", ...rest }: {
  size?: number;
  weight?: number;
  anchor?: "start" | "middle" | "end";
} & Omit<ComponentProps<"text">, "fontSize" | "fontWeight" | "textAnchor">) {
  return (
    <text
      fontSize={size}
      fontWeight={weight}
      fill={fill}
      textAnchor={anchor}
      dominantBaseline="central"
      {...rest}
    />
  );
}

/** The head of an arrow that carries a flow. */
const flowHead = (weight: number) => 4 * weight + 2;

/** Outline of an arrow whose tip lies exactly on (x2, y2). Shaft and notched head are one shape,
 *  so no seam shows between them. */
export function arrowPath(
  [x1, y1]: [number, number],
  [x2, y2]: [number, number],
  weight: number,
  head = flowHead(weight),
): string {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const dx = (x2 - x1) / length;
  const dy = (y2 - y1) / length;
  const headLength = Math.min(head, 0.52 * length);
  const halfHead = 0.45 * headLength;
  const at = (along: number, across: number) =>
    `${x1 + along * dx - across * dy},${y1 + along * dy + across * dx}`;
  const neck = length - 0.78 * headLength;
  return `M${[
    at(0, -weight / 2),
    at(neck, -weight / 2),
    at(length - headLength, -halfHead),
    `${x2},${y2}`,
    at(length - headLength, halfHead),
    at(neck, weight / 2),
    at(0, weight / 2),
  ].join("L")}Z`;
}

/** Width in Å of the square each render covers, centred on the centre atom. */
const RENDER_SPAN = { frame: 10, water: 8 };

/** One of the ray-traced molecules. `scale` is px per Å. */
export function Molecule({ name, x, y, scale, opacity }: {
  name: "core" | "shell" | `frame-${number}`;
  x: number;
  y: number;
  scale: number;
  opacity?: number;
}) {
  const span = scale * (name.startsWith("frame") ? RENDER_SPAN.frame : RENDER_SPAN.water);
  return (
    <image
      href={withBasePath(`/figures/mlff-scenes/${name}.webp`)}
      x={x - span / 2}
      y={y - span / 2}
      width={span}
      height={span}
      opacity={opacity}
    />
  );
}

/** The cutoff sphere. Its three great circles are the cuts by the coordinate planes of the data,
 *  seen in the same view as the atoms: solid on the near side, dashed behind. */
export function CutoffSphere({ x, y, radius, view }: { x: number; y: number; radius: number; view: ViewMatrix }) {
  const gradient = useId();
  const halves = [0, 1, 2].flatMap((normal) => {
    const [j, k] = [(normal + 1) % 3, (normal + 2) % 3];
    const start = Math.atan2(-view[2][j], view[2][k]);
    const minor = radius * Math.abs(view[2][normal]);
    const sweep = view[2][normal] < 0 ? 1 : 0;
    return [start, start + Math.PI].map((t, side) => {
      const ex = radius * (view[0][j] * Math.cos(t) + view[0][k] * Math.sin(t));
      const ey = radius * (view[1][j] * Math.cos(t) + view[1][k] * Math.sin(t));
      const turn = (Math.atan2(ey, ex) * 180) / Math.PI;
      return {
        behind: side === 1,
        d: `M${x + ex},${y + ey}A${radius},${minor},${turn},0,${sweep},${x - ex},${y - ey}`,
      };
    });
  });
  return (
    <g>
      <defs>
        <radialGradient id={gradient} cx=".38" cy=".32" r=".72">
          <stop offset="0" stopColor={INVARIANT} stopOpacity="0" />
          <stop offset=".73" stopColor={INVARIANT} stopOpacity=".045" />
          <stop offset="1" stopColor={INVARIANT} stopOpacity=".16" />
        </radialGradient>
      </defs>
      <circle
        cx={x}
        cy={y}
        r={radius}
        fill={`url(#${gradient})`}
        stroke={INVARIANT}
        strokeWidth={LINE.thin}
        opacity=".85"
        data-mlff-cutoff-shell
      />
      {halves.map(({ d, behind }) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke={INVARIANT}
          strokeWidth={LINE.hair}
          strokeLinecap="round"
          strokeDasharray={behind ? "3 4" : undefined}
          opacity={behind ? 0.3 : 0.55}
        />
      ))}
    </g>
  );
}
