"use client";

import { useMeasuredBox } from "../useMeasuredBox";
import katex from "katex";
import "katex/dist/katex.min.css";
import { LINE } from "@/lib/lineWeight";

/** Tick lengths and the clear space between a tick and its numeral, in CSS px. */
export const PLOT_TICK = { minor: 3, major: 6, gap: 4 } as const;

/** Room beside the data area. Left holds a major tick and the widest numeral, 10⁻¹⁰; right holds
 *  half of the slider's thumb, because the slider draws on the same x axis. */
export const PLOT_INSET = { left: 44, right: 16 } as const;

/** Axis numerals, in CSS px: the size of the metadata register (DESIGN.md §2). */
export const PLOT_NUMERAL = 12;

/** Half of Pretendard's cap height, in em: a baseline this far below a line centres figures on it. */
export const PLOT_CAP_HALF = 1448 / 2048 / 2;

export function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Centre of the pixel holding `value`. A 1px line drawn there stays sharp at scale 1. */
export function pixelCentre(value: number) {
  return Math.floor(value) + 0.5;
}

/** Dash pattern with the gap adjusted so that a line of this length starts and ends on a dash. */
export function fittedDash(length: number, dash: number, gap: number) {
  const periods = Math.max(1, Math.round((length - dash) / (dash + gap)));
  return `${dash} ${(length - dash) / periods - dash}`;
}

/** Text width from Pretendard's advances, for laying text out before it is painted. */
export function plotTextWidth(text: string, fontSize: number) {
  const advance = (glyph: string) =>
    /[\u3131-\uD79D%mw]/.test(glyph) ? 0.864
      : /[ .]/.test(glyph) ? 0.25
      : /[a-z]/i.test(glyph) ? 0.56
      : 0.6;
  return [...text].reduce((sum, glyph) => sum + advance(glyph), 0) * fontSize;
}

export interface PlotOverlay {
  x: number;
  y: number;
  text?: string;
  latex?: string;
  color?: string;
  align?: "start" | "middle" | "end";
  fontSize?: number;
  className?: string;
}

export interface PlotFontScale {
  axisLabel: number;
  tick: number;
  annotation: number;
}

export interface PlotMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PlotContext {
  width: number;
  height: number;
  innerWidth: number;
  innerHeight: number;
  margin: PlotMargins;
  font: PlotFontScale;
}

export interface PlotRender {
  svg: React.ReactNode;
  overlays?: PlotOverlay[];
}

function computePlotContext(
  width: number,
  aspectRatio: number,
  minHeight: number,
  maxHeight: number,
): PlotContext {
  const height = clampNumber(Math.round(width * aspectRatio), minHeight, maxHeight);
  const font = {
    axisLabel: clampNumber(Math.round(width * 0.042), 14, 16),
    tick: PLOT_NUMERAL,
    annotation: clampNumber(Math.round(width * 0.037), 12.5, 14),
  } as const;
  const margin = {
    // The y title's line, then a line for the label of a marker, then clear of the top data point.
    top: Math.round(font.axisLabel + font.annotation + 15),
    right: PLOT_INSET.right,
    // The axis, its ticks and numerals, then the x title's line.
    bottom: Math.round(
      LINE.thin + PLOT_TICK.major + PLOT_TICK.gap + 2 * PLOT_CAP_HALF * font.tick + 8 + font.axisLabel,
    ),
    left: PLOT_INSET.left,
  } as const;
  return {
    width,
    height,
    innerWidth: width - margin.left - margin.right,
    innerHeight: height - margin.top - margin.bottom,
    margin,
    font,
  };
}

export function PlotContainer({
  children,
  ariaLabel,
  className,
  aspectRatio = 0.72,
  minHeight = 220,
  maxHeight = 280,
}: {
  children: (context: PlotContext) => PlotRender;
  ariaLabel: string;
  className?: string;
  aspectRatio?: number;
  minHeight?: number;
  maxHeight?: number;
}) {
  // The viewBox is written from the measured width with no floor on it, so one unit is one CSS px.
  // A floor would shrink the whole drawing in a narrower container, labels and strokes included.
  const [measureRef, measured] = useMeasuredBox<HTMLDivElement>({ width: 360, height: 260 });
  const context = computePlotContext(measured.width, aspectRatio, minHeight, maxHeight);
  const { width, height, font } = context;
  const rendered = children(context);

  return (
    <div
      className={`border border-border bg-card p-4 ${className ?? ""}`}
      role="img"
      aria-label={ariaLabel}
    >
      <div ref={measureRef} className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block w-full h-auto"
        >
          {rendered.svg}
        </svg>
        {rendered.overlays?.map((overlay, index) => {
          const content = overlay.latex
            ? katex.renderToString(overlay.latex, {
                throwOnError: false,
                displayMode: false,
              })
            : null;
          const alignShift =
            overlay.align === "end" ? "-100%" : overlay.align === "start" ? "0%" : "-50%";
          const style = {
            left: `${(overlay.x / width) * 100}%`,
            top: `${(overlay.y / height) * 100}%`,
            color: overlay.color ?? PLOT_COLORS.axisLabel,
            fontSize: overlay.fontSize ?? font.axisLabel,
            transform: `translate(${alignShift}, -50%)`,
          } as const;

          return (
            <div
              key={`${overlay.latex ?? overlay.text ?? "overlay"}-${index}`}
              className={`pointer-events-none absolute whitespace-nowrap leading-none ${overlay.className ?? ""}`}
              style={style}
            >
              {content ? (
                <span dangerouslySetInnerHTML={{ __html: content }} />
              ) : (
                overlay.text
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const PLOT_COLORS = {
  axis: "var(--plot-axis)",
  axisLabel: "var(--plot-label)",
  grid: "var(--plot-grid)",
  text: "var(--plot-text)",
} as const;
