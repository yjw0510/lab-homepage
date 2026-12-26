"use client";

import { useEffect, useState } from "react";
import { scaleLog } from "d3-scale";
import { line } from "d3-shape";
import { withBasePath } from "@/lib/basePath";
import { LINE } from "@/lib/lineWeight";
import { parseScfPlotData, SCF_PLOT_FALLBACK, type ScfPlotData } from "../dft/scfData";
import {
  clampNumber,
  fittedDash,
  pixelCentre,
  PLOT_CAP_HALF,
  PLOT_COLORS,
  PLOT_TICK,
  PlotContainer,
  plotTextWidth,
} from "./PlotContainer";
import { ScfAxis, scfPitch } from "./ScfAxis";

const LOG_FLOOR = -10;

const superscript = (exponent: number) =>
  String(exponent).replace(/./g, (glyph) => (glyph === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(glyph)]));

export function SCFPlot({
  progress,
  accentColor,
  activeIndexOverride,
  lang = "en",
}: {
  progress: number;
  accentColor: string;
  activeIndexOverride?: number;
  lang?: string;
}) {
  const ko = lang === "ko";
  const [data, setData] = useState<ScfPlotData>(SCF_PLOT_FALLBACK);

  useEffect(() => {
    fetch(withBasePath("/data/multiscale/dft/scf.json"))
      .then((response) => response.json())
      .then((next) => {
        const parsed = parseScfPlotData(next);
        if (parsed) setData(parsed);
      })
      .catch(() => {});
  }, []);

  const chartLength = data.trajectory?.length ?? data.deltaE.length;
  const activeIndex = Math.max(
    0,
    Math.min(
      chartLength - 1,
      activeIndexOverride ?? Math.round(progress * Math.max(0, chartLength - 1)),
    ),
  );

  return (
    <PlotContainer ariaLabel={ko ? "전자 밀도를 다시 계산할수록 줄어드는 에너지 변화" : "Energy change decreasing as the electron density is recalculated"}>
      {({ width, height, innerHeight, margin, font }) => {
        // Iteration 1 has no prior energy, so its deltaE is null: it keeps its x slot and is not drawn.
        const chart: { iteration: number; deltaE: number | null }[] = (data.trajectory?.length ? data.trajectory : data.deltaE.map((deltaE, index) => ({
          iteration: index + 1,
          deltaE,
        }))).map((point) => ({
          iteration: point.iteration,
          deltaE: point.deltaE === null ? null : Math.max(1e-12, point.deltaE),
        }));
        const drawn = chart.flatMap((point) => (point.deltaE === null ? [] : [point.deltaE]));
        const pitch = scfPitch(width, chart.length);
        const x = (index: number) => index * pitch + 0.5;
        const end = x(chart.length - 1) + 0.5;
        // The top of the axis comes from the data: the first updates change the energy by more than
        // 1000 Ha, decades above the rest of the run.
        const top = Math.max(10, ...drawn);
        const yScale = scaleLog().domain([10 ** LOG_FLOOR, top]).range([innerHeight, 0]);
        const path = line<{ iteration: number; deltaE: number | null }>()
          .defined((d) => d.deltaE !== null)
          .x((_, index) => x(index))
          .y((d) => yScale(d.deltaE as number))(chart) || "";
        const decades = Array.from(
          { length: Math.floor(Math.log10(top)) - LOG_FLOOR + 1 },
          (_, i) => ({ exponent: LOG_FLOOR + i, y: pixelCentre(yScale(10 ** (LOG_FLOOR + i))) }),
        );
        const major = decades.filter(({ exponent }) => exponent % 2 === 0);
        const minor = decades.filter(({ exponent }) => exponent % 2 !== 0);
        const thresholdY = pixelCentre(yScale(data.threshold));
        const activeX = x(activeIndex);
        const activeDelta = chart[activeIndex].deltaE;
        const activeLabel = ko ? "현재" : "current";
        const activeLabelHalf = plotTextWidth(activeLabel, font.annotation) / 2;
        // The label's line under the y title, and the guide that hangs from it.
        const labelY = font.axisLabel + 6 + font.annotation / 2 - margin.top;
        const guideTop = labelY + font.annotation / 2 + 2;
        // Neighbouring dots stay apart whatever the pitch.
        const dotRadius = Math.min(3, pitch * 0.36);

        return {
          svg: (
            <g transform={`translate(${margin.left},${margin.top})`}>
              {/* The axis and the threshold already rule their own rows. */}
              <path
                d={major
                  .filter(({ exponent, y }) => exponent !== LOG_FLOOR && y !== thresholdY)
                  .map(({ y }) => `M${LINE.thin} ${y}H${end}`).join("")}
                stroke={PLOT_COLORS.grid} strokeWidth={LINE.hair} />
              <path d={minor.map(({ y }) => `M0 ${y}h${-PLOT_TICK.minor}`).join("")}
                    stroke={PLOT_COLORS.axis} strokeWidth={LINE.hair} />
              <path d={major.map(({ y }) => `M0 ${y}h${-PLOT_TICK.major}`).join("")}
                    stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
              {major.map(({ exponent, y }) => (
                <text key={exponent} x={-PLOT_TICK.major - PLOT_TICK.gap} y={y + PLOT_CAP_HALF * font.tick}
                      textAnchor="end" className="type-mono-meta" fontSize={font.tick}
                      fill={PLOT_COLORS.axisLabel}>
                  10{superscript(exponent)}
                </text>
              ))}
              <line x1={LINE.thin / 2} y1={0} x2={LINE.thin / 2} y2={innerHeight}
                    stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
              <g transform={`translate(0 ${innerHeight})`}>
                <ScfAxis iterations={chart.map((point) => point.iteration)} pitch={pitch}
                         activeIndex={activeIndex} activeColor={accentColor} />
              </g>

              <line x1={LINE.thin} y1={thresholdY} x2={end} y2={thresholdY}
                    stroke="#ef4444" strokeWidth={LINE.thin}
                    strokeDasharray={fittedDash(end - LINE.thin, 5, 4)} opacity={0.7} />
              {/* The slider's cursor, carried through the plot down to its tick. */}
              <line x1={activeX} y1={innerHeight} x2={activeX} y2={guideTop}
                    stroke={accentColor} strokeWidth={LINE.thin}
                    strokeDasharray={fittedDash(innerHeight - guideTop, 4, 4)} opacity={0.6} />
              <path d={path} fill="none" stroke={accentColor} strokeWidth={LINE.strong}
                    strokeLinecap="round" strokeLinejoin="round" />
              {chart.map((point, index) =>
                point.deltaE === null ? null : (
                  <circle key={`${point.iteration}-${index}`} cx={x(index)} cy={yScale(point.deltaE)}
                          r={dotRadius} fill={accentColor} />
                ))}
              {activeDelta === null ? null : (
                <g>
                  <circle cx={activeX} cy={yScale(activeDelta)} r={5}
                          fill="var(--card)" stroke={accentColor} strokeWidth={LINE.strong} />
                  <circle cx={activeX} cy={yScale(activeDelta)} r={2} fill={accentColor} />
                </g>
              )}
              {/* Centred on the cursor, and held inside the drawing at either end. */}
              <text
                x={clampNumber(activeX, activeLabelHalf - margin.left, width - margin.left - activeLabelHalf)}
                y={labelY + PLOT_CAP_HALF * font.annotation}
                textAnchor="middle"
                fill={accentColor}
                fontSize={font.annotation}
                fontWeight={600}
              >
                {activeLabel}
              </text>
            </g>
          ),
          overlays: [
            {
              x: 0,
              y: font.axisLabel / 2,
              text: ko ? "에너지 변화(로그 눈금)" : "Energy change (log scale)",
              align: "start",
              color: PLOT_COLORS.axisLabel,
              fontSize: font.axisLabel,
            },
            {
              x: margin.left + end / 2,
              y: height - font.axisLabel / 2,
              text: ko ? "밀도 갱신 횟수" : "Density update",
              align: "middle",
              color: PLOT_COLORS.axisLabel,
              fontSize: font.axisLabel,
            },
            // Above the dashed line at its left end, where the curve is still decades higher.
            {
              x: margin.left + 8,
              y: margin.top + thresholdY - font.annotation,
              text: ko ? "계산 종료 기준" : "stopping threshold",
              align: "start",
              // The line's red measures 3.7:1 as text on the light card; the darker red holds 6.3:1.
              color: "light-dark(#b91c1c, #ef4444)",
              fontSize: font.annotation,
              className: "font-semibold",
            },
          ],
        };
      }}
    </PlotContainer>
  );
}
