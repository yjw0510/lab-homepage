"use client";

import { useEffect, useState } from "react";
import { scaleLinear } from "d3-scale";
import { withBasePath } from "@/lib/basePath";
import { LINE } from "@/lib/lineWeight";
import {
  COORDINATION_COLORS,
  ELECTROLYTE_JSON_PATH,
  type CoordinationSummary,
} from "../allatom/electrolyteData";
import {
  pixelCentre,
  PLOT_CAP_HALF,
  PLOT_COLORS,
  PLOT_TICK,
  PlotContainer,
  plotTextWidth,
} from "./PlotContainer";

/**
 * One observable, as it comes out of the run: how often each coordination number turns up, and
 * where the mean sits among them.
 *
 * Bars run horizontally. Upright, the 76 % column left more than half the panel as empty sky
 * above the 18 % and 5 % bars. Lying down, the long bar is simply long.
 *
 * The counts stand between two rules. The left one is the count axis, with a tick for each count
 * on its inner face and the mean pointing at its outer face, so the pointer reads on the same
 * scale as the bars without crossing one: 3.83 lies inside the 76 % bar's own thickness. The
 * right one is the range each colour stands for, and the bars grow out of it.
 *
 * Each band is named on the bar carrying nearly all of it rather than in a legend strip, because
 * its rows are contiguous and a detached key only adds eye travel.
 */

/**
 * Same thresholds and the same three colours the scene paints the ions with. `label` marks the
 * row each band's name is written on, which is the row carrying nearly all of that band. The
 * names are the intervals themselves, so they need no translating and read as the axis does.
 */
export const BANDS = [
  { max: 3, color: COORDINATION_COLORS[0], label: 3, name: "≤ 3" },
  { max: 4, color: COORDINATION_COLORS[1], label: 4, name: "4" },
  { max: Infinity, color: COORDINATION_COLORS[2], label: 5, name: "≥ 5" },
] as const;

const bandOf = (count: number) => BANDS.findIndex((band) => count <= band.max);

/** Largest odd whole number up to `value`. A row and a bar of odd height share a middle pixel
 *  with the 1px tick between them. */
const oddFloor = (value: number) => 2 * Math.floor((value - 1) / 2) + 1;

/** Bar thickness as a share of the distance between two ticks. */
const BAR_SHARE = 0.65;
const POINTER = { length: 6, half: 4 };

// Drawn if the asset has not arrived yet, from the same run, so the shape never jumps.
const FALLBACK: CoordinationSummary = {
  criterionNm: 0.28,
  mean: 3.83,
  blockError: 0.018,
  histogram: [308, 78, 367, 9379, 40032, 2601, 3, 0],
  ionFrames: 52768,
};

export function AllAtomCoordinationPlot({
  accentColor,
  lang = "en",
}: {
  accentColor: string;
  lang?: string;
}) {
  const [data, setData] = useState<CoordinationSummary>(FALLBACK);

  useEffect(() => {
    fetch(withBasePath(ELECTROLYTE_JSON_PATH))
      .then((response) => response.json())
      .then((next) => {
        const coordination = next?.coordination;
        if (Array.isArray(coordination?.histogram) && typeof coordination?.mean === "number") {
          setData(coordination as CoordinationSummary);
        }
      })
      .catch(() => {});
  }, []);

  const ko = lang === "ko";
  // Counts nobody ever reaches are not drawn: a row of empty slots is not a measurement.
  const last = data.histogram.reduce((high, value, index) => (value > 0 ? index : high), 0);
  const first = data.histogram.findIndex((value) => value > 0);
  const counts = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const share = (count: number) => (data.histogram[count] ?? 0) / Math.max(1, data.ionFrames);
  const widest = Math.max(...counts.map(share));

  return (
    <PlotContainer
      ariaLabel={ko
        ? "리튬 이온 주변에 있는 산소 원자 수의 분포와 평균"
        : "Distribution and average number of oxygen atoms around each lithium ion"}
      aspectRatio={0.46}
      minHeight={150}
      maxHeight={192}
    >
      {({ width, height, font }) => {
        const labelFor = (count: number) => {
          const band = BANDS[bandOf(count)];
          const named = band.label === count;
          const value = named
            ? counts.filter((c) => bandOf(c) === bandOf(count)).reduce((sum, c) => sum + share(c), 0)
            : share(count);
          return {
            value: value >= 0.01 ? `${Math.round(value * 100)}%` : "",
            name: named ? band.name : "",
          };
        };
        const labelWidth = (count: number) => {
          const label = labelFor(count);
          return plotTextWidth(label.value + label.name, font.annotation) + (label.name ? font.annotation / 2 : 0);
        };

        // Columns from the left: the mean and its pointer, the count axis and its ticks, the
        // counts, the band ranges, the bars, and the longest bar's label.
        const meanText = `${ko ? "평균" : "mean"} ${data.mean.toFixed(1)}`;
        const axisX = Math.ceil(
          plotTextWidth(meanText, font.annotation) + PLOT_TICK.gap + POINTER.length,
        );
        const countX = axisX + LINE.thin + PLOT_TICK.minor + PLOT_TICK.gap;
        const rangeX = Math.ceil(countX + plotTextWidth(String(last), font.tick) + PLOT_TICK.gap);
        const barX = rangeX + LINE.strong;
        const labelGap = font.annotation * 0.45;
        const x = scaleLinear()
          .domain([0, widest])
          .range([0, width - barX - labelGap - Math.max(...counts.map(labelWidth))]);

        const caption = ko ? "리튬 이온의 비율" : "Share of lithium ions";
        const axisBlock = Math.ceil(
          LINE.thin + PLOT_TICK.major + PLOT_TICK.gap + 2 * PLOT_CAP_HALF * font.tick + 8 + font.annotation,
        );
        const rowHeight = oddFloor((height - axisBlock) / counts.length);
        const barHeight = oddFloor(rowHeight * BAR_SHARE);
        const y = (count: number) => (count - first + 0.5) * rowHeight;
        const rowsEnd = counts.length * rowHeight;

        // The share axis closes on the first ten-percent step past the longest bar. Its zero tick
        // carries the band ranges on down, so it is as wide as they are.
        const steps = Array.from({ length: Math.ceil(widest * 10) + 1 }, (_, i) => ({
          percent: i * 10,
          x: i === 0 ? rangeX + LINE.strong / 2 : pixelCentre(barX + x(i / 10)),
        }));
        const lastStep = steps[steps.length - 1];
        const ticks = (every20: boolean) =>
          steps
            .filter(({ percent }) => percent > 0 && (percent % 20 === 0) === every20)
            .map((step) =>
              `M${step.x} ${rowsEnd + LINE.thin}v${every20 ? PLOT_TICK.major : PLOT_TICK.minor}`)
            .join("");

        return {
          svg: (
            <g>
              <path
                d={`M${axisX + LINE.thin / 2} ${y(first) - LINE.thin / 2}V${y(last) + LINE.thin / 2}`}
                stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
              <path
                d={counts.map((count) => `M${axisX + LINE.thin} ${y(count)}h${PLOT_TICK.minor}`).join("")}
                stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
              {/* The mean on the count axis, its tip on the axis's outer face. */}
              <path
                d={`M${axisX} ${y(data.mean)}l${-POINTER.length} ${-POINTER.half}v${2 * POINTER.half}z`}
                fill={accentColor} />
              <text x={0} y={y(data.mean) + PLOT_CAP_HALF * font.annotation}
                    fontSize={font.annotation} fontWeight={600} fill={accentColor}>
                {meanText}
              </text>

              {BANDS.map((band, index) => {
                const rows = counts.filter((count) => bandOf(count) === index);
                return rows.length ? (
                  <rect key={band.name} x={rangeX} y={(rows[0] - first) * rowHeight}
                        width={LINE.strong} height={rows.length * rowHeight} fill={band.color} />
                ) : null;
              })}

              {counts.map((count) => {
                const label = labelFor(count);
                // Counts seen in under one frame in a hundred still show that they occur.
                const barWidth = Math.max(LINE.strong, x(share(count)));
                return (
                  <g key={count}>
                    <text x={countX} y={y(count) + PLOT_CAP_HALF * font.tick}
                          className="type-mono-meta" fontSize={font.tick} fill={PLOT_COLORS.axisLabel}>
                      {count}
                    </text>
                    <rect x={barX} y={y(count) - barHeight / 2} width={barWidth}
                          height={barHeight} fill={BANDS[bandOf(count)].color} />
                    {label.value ? (
                      <text x={barX + barWidth + labelGap} y={y(count) + PLOT_CAP_HALF * font.annotation}
                            fontSize={font.annotation} fill={PLOT_COLORS.axisLabel}>
                        <tspan fontWeight={600}>{label.value}</tspan>
                        <tspan dx={font.annotation / 2}>{label.name}</tspan>
                      </text>
                    ) : null}
                  </g>
                );
              })}

              <path d={`M${rangeX} ${rowsEnd + LINE.thin / 2}H${lastStep.x + LINE.thin / 2}`}
                    stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
              <path d={`M${steps[0].x} ${rowsEnd + LINE.thin}v${PLOT_TICK.major}`}
                    stroke={PLOT_COLORS.axis} strokeWidth={LINE.strong} />
              <path d={ticks(false)} stroke={PLOT_COLORS.axis} strokeWidth={LINE.hair} />
              <path d={ticks(true)} stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
              {steps.map((step) =>
                step.percent % 20 === 0 ? (
                  <text key={step.percent} x={step.x}
                        y={rowsEnd + LINE.thin + PLOT_TICK.major + PLOT_TICK.gap + 2 * PLOT_CAP_HALF * font.tick}
                        textAnchor="middle" className="type-mono-meta" fontSize={font.tick}
                        fill={PLOT_COLORS.axisLabel}>
                    {step.percent}{step === lastStep ? "%" : ""}
                  </text>
                ) : null)}
            </g>
          ),
          overlays: [
            // The share axis's title. It does not repeat the criterion the provenance block states.
            {
              x: Math.min(rangeX, width - plotTextWidth(caption, font.annotation)),
              y: rowsEnd + axisBlock - font.annotation / 2,
              text: caption,
              align: "start" as const,
              color: PLOT_COLORS.axisLabel,
              fontSize: font.annotation,
            },
          ],
        };
      }}
    </PlotContainer>
  );
}
