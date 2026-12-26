"use client";

import { useId } from "react";
import { LINE } from "@/lib/lineWeight";
import { arrowPath, AXIS, Label, Molecule, PAPER } from "./MlffMarks";
import type { StageLayout } from "./mlffLayout";

/** Drawn size of all five arrangements laid over one another, in px, and the offset of its middle
 *  from the centre atom. */
export interface Trace {
  scale: number;
  width: number;
  height: number;
  middle: { x: number; y: number };
}

const TITLE_SIZE = 18;
const LINE_STEP = 21;
const SUBTITLE_SIZE = 12;
/** Gap between two neighbouring ranges, and between a range and the vertical axis. */
const RANGE_GAP = 9;

/** The axes are concepts, not measurements: only the order and the overlap of the three ranges
 *  mean anything, so there are no numbers on them. */
export function reachLayout(width: number, height: number, trace: Trace, layout: StageLayout) {
  const { side, tight, grow } = layout;
  const left = side + 3;
  const right = width - side - 2;
  const top = grow(34, 42);
  const bottom = height - (tight ? grow(76, 88) : grow(58, 72));
  const dx = right - left;
  const dy = bottom - top;
  const upper = top + dy * 0.22;
  const lower = top + dy * 0.72;
  const mlffRight = right - dx / 14;
  const mlffLeft = Math.max(left + RANGE_GAP, mlffRight - Math.max(dx * 0.78, trace.width + 20));
  return {
    left,
    right,
    top,
    bottom,
    /** Height at which the learned model's range is entered. */
    entry: (upper + lower) / 2,
    ranges: [
      { id: "dft", x1: left + RANGE_GAP, y1: top + 3, x2: left + dx * 0.58, y2: upper - RANGE_GAP },
      { id: "mlff", x1: mlffLeft, y1: upper, x2: mlffRight, y2: lower },
      { id: "aa", x1: right - dx * 0.61, y1: lower + RANGE_GAP, x2: right - 2, y2: bottom - 24 },
    ] as const,
  };
}

const COPY = {
  ko: {
    match: "양자 계산과의 일치도",
    reach: "시간과 계의 크기",
    short: ["짧은 시간", "작은 계"],
    long: ["긴 시간", "큰 계"],
    ranges: { dft: ["DFT", "기준"], mlff: ["MLFF", "양자 계산을 학습"], aa: ["고전 역장", "단순한 식"] },
    label: "DFT와 머신러닝 역장, 고전 역장의 비교. 머신러닝 역장은 DFT에 가까운 정확도로 더 큰 계를 더 오래 계산한다. 고전 역장은 덜 정확하지만 가장 큰 계를 가장 오래 계산한다.",
  },
  en: {
    match: "match to quantum data",
    reach: "time and size",
    short: ["short, small"],
    long: ["long, large"],
    ranges: { dft: ["DFT", "reference"], mlff: ["MLFF", "quantum-trained"], aa: ["classical", "simple formulas"] },
    label: "Comparison of DFT, machine-learning force fields, and classical force fields. Machine-learning force fields come close to DFT in accuracy and simulate larger systems for longer. Classical force fields are less accurate but simulate the largest systems for the longest times.",
  },
};

export function ReachChart({ ko, width, height, trace, layout, frame, frameCount }: {
  ko: boolean;
  width: number;
  height: number;
  trace: Trace;
  layout: StageLayout;
  /** Which arrangement is drawn solid; the others lie faintly under it. */
  frame: number;
  frameCount: number;
}) {
  const pattern = useId();
  const { side, tight, grow } = layout;
  const { left, right, top, bottom, ranges } = reachLayout(width, height, trace, layout);
  const copy = COPY[ko ? "ko" : "en"];
  const ends = (words: string[]) => (tight ? words : [words.join(" · ")]);

  return (
    <svg width={width} height={height} role="img" aria-label={copy.label}>
      <Label x={side} y={grow(14, 18)} size={tight ? 11 : 12} weight={600} anchor="start">{copy.match}</Label>
      {/* Each axis starts on the outer edge of the other, which squares the corner. */}
      <path d={arrowPath([left - LINE.thin / 2, bottom + 0.5], [right, bottom + 0.5], LINE.thin)} fill={AXIS} />
      <path d={arrowPath([left, bottom + 1], [left, top - 5], LINE.thin)} fill={AXIS} />

      {/* Each range casts its two spans: a bar beside the vertical axis, one above the horizontal. */}
      {ranges.map(({ id, x1, y1, x2, y2 }, i) => {
        const color = `var(--lv-${id})`;
        const bar = bottom - 6 * (ranges.length - i);
        const weight = id === "mlff" ? LINE.heavy : LINE.strong;
        return (
          <g key={id} stroke={color} fill="none">
            <path
              d={`M${x1},${y2}V${bar}M${x2},${y2}V${bar}M${left + 5},${y1}H${x1}M${left + 5},${y2}H${x1}`}
              strokeWidth={LINE.hair}
              strokeDasharray="2 3"
              opacity=".5"
            />
            <path d={`M${x1},${bar}H${x2}M${left + 4},${y1}V${y2}`} strokeWidth={weight} />
          </g>
        );
      })}

      {ranges.map(({ id, x1, y1, x2, y2 }, i) => {
        const color = `var(--lv-${id})`;
        const [name, note] = copy.ranges[id];
        const subject = id === "mlff";
        const middle = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
        // Name and note are one block, and in the learned model's range the molecule joins it.
        const legend = TITLE_SIZE / 2 + LINE_STEP + SUBTITLE_SIZE / 2 + 14;
        const nameY = subject
          ? middle.y - (legend + trace.height) / 2 + TITLE_SIZE / 2
          : middle.y - (LINE_STEP + SUBTITLE_SIZE / 2 - 15 / 2) / 2;
        const origin = {
          x: middle.x - trace.scale * trace.middle.x,
          y: middle.y + legend / 2 - trace.scale * trace.middle.y,
        };
        return (
          <g key={id}>
            <pattern
              id={`${pattern}${id}`}
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
              patternTransform={`rotate(${i === 1 ? -45 : 45})`}
            >
              <line x1="2.5" y1="0" x2="2.5" y2="5" stroke={color} strokeWidth={LINE.hair} opacity=".58" />
            </pattern>
            <rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} fill={PAPER} />
            <rect
              x={x1}
              y={y1}
              width={x2 - x1}
              height={y2 - y1}
              fill={`var(--lv-${id}-wash)`}
              stroke={`var(--lv-${id}-line)`}
              strokeWidth={LINE.thin}
            />
            <rect x={x1} y={y1} width={x2 - x1} height="6" fill={`url(#${pattern}${id})`} />
            <line x1={x1} y1={y1} x2={x2} y2={y1} stroke={color} strokeWidth={subject ? LINE.heavy : LINE.strong} />
            <Label
              x={middle.x}
              y={nameY}
              size={subject ? TITLE_SIZE : 15}
              weight={700}
              fill={id === "aa" ? color : `var(--lv-${id}-text)`}
            >
              {name}
            </Label>
            <Label x={middle.x} y={nameY + LINE_STEP} size={SUBTITLE_SIZE}>{note}</Label>
            {subject ? (
              <>
                {Array.from({ length: frameCount }, (_, k) => k).filter((k) => k !== frame).map((k) => (
                  <Molecule key={k} name={`frame-${k + 1}`} x={origin.x} y={origin.y} scale={trace.scale} opacity={0.14} />
                ))}
                <Molecule name={`frame-${frame + 1}`} x={origin.x} y={origin.y} scale={trace.scale} />
              </>
            ) : null}
          </g>
        );
      })}

      {([["start", left, copy.short], ["end", right, copy.long]] as const).flatMap(([anchor, x, words]) =>
        ends(words).map((word, i) => (
          <Label key={word} x={x} y={bottom + grow(17, 20) + 17 * i} anchor={anchor}>{word}</Label>
        )))}
      <Label x={(left + right) / 2} y={height - grow(14, 21)} size={13} weight={600} fill="var(--foreground)">
        {copy.reach}
      </Label>
    </svg>
  );
}
