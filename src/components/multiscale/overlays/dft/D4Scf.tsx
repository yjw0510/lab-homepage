import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/basePath";
import { LINE } from "@/lib/lineWeight";
import { MechanismHeader, MechanismPanel } from "../../MechanismPanel";
import { parseScfConvergence, SCF_FALLBACK, type ScfConvergenceData } from "../../dft/scfData";
import {
  clampNumber,
  fittedDash,
  pixelCentre,
  PLOT_CAP_HALF,
  PLOT_COLORS,
  PLOT_INSET,
  PLOT_NUMERAL,
  PLOT_TICK,
  plotTextWidth,
} from "../../plots/PlotContainer";
import { ScfAxis, scfPitch } from "../../plots/ScfAxis";
import { useMeasuredBox } from "../../useMeasuredBox";
import { MULTISCALE_PANEL, MULTISCALE_TYPE } from "../../visualRules";
import { useDftMechanismData } from "./DftMechanismContext";

/** Powers of ten with a numeral on the energy axis: every fourth, so that 10⁻⁸, the run's
 *  stopping threshold, is one of them. */
const LABELLED_DECADES = 4;
const LOG_MIN = -10;

/** The line of text above the chart, which is also its type size, and the clear space under it.
 *  The top numeral's exponent rises 6px above its gridline and stays clear of the unit. */
const LABEL_LINE = 12;
const LABEL_GAP = 8;

const DONE = "var(--lv-dft)";
const PENDING = "var(--plot-dim)";

export function D4Scf({
  lang,
  isMobile,
}: {
  lang: string;
  isMobile: boolean;
}) {
  const ko = lang === "ko";
  const data = useDftMechanismData();
  const snapshot = data.scfSnapshot;
  const [scf, setScf] = useState<ScfConvergenceData>(SCF_FALLBACK);

  useEffect(() => {
    fetch(withBasePath("/data/multiscale/dft/scf.json"))
      .then((response) => response.json())
      .then((next) => {
        const parsed = parseScfConvergence(next);
        if (parsed) setScf(parsed);
      })
      .catch(() => {});
  }, []);

  const activeIndex = Math.max(
    0,
    Math.min(snapshot?.index ?? 0, scf.trajectory.length - 1),
  );
  const activePoint = scf.trajectory[activeIndex] ?? scf.trajectory[0];
  const activeDelta = typeof activePoint?.deltaE === "number" ? activePoint.deltaE : null;
  const converged = activeDelta !== null && activeDelta < scf.threshold;

  // The svg has no viewBox, so one unit is one CSS px at any width.
  const [chartSvgRef, chartBox] = useMeasuredBox<SVGSVGElement>({ width: 520, height: 168 });

  // Update i sits where the slider and the rail plot put it, on ScfAxis's own ticks. Update 1 has
  // no prior energy, so its deltaE is null: it keeps its place on the axis and is not drawn.
  const pitch = scfPitch(chartBox.width, scf.trajectory.length);
  const x = (index: number) => PLOT_INSET.left + index * pitch + 0.5;
  const plotRight = x(scf.trajectory.length - 1) + 0.5;
  const plotTop = LABEL_LINE + LABEL_GAP;
  const labelY = LABEL_LINE / 2 + PLOT_CAP_HALF * LABEL_LINE;
  const guideTop = LABEL_LINE + 2;
  const axisY = Math.floor(
    chartBox.height - LINE.thin - PLOT_TICK.major - PLOT_TICK.gap - 2 * PLOT_CAP_HALF * PLOT_NUMERAL,
  );
  // The top of the axis is read off the run: its first updates change the energy by more than
  // 1000 Ha.
  const logMax = Math.max(0, Math.ceil(Math.log10(
    Math.max(...scf.trajectory.flatMap((point) => (point.deltaE === null ? [] : [point.deltaE])), 1))));
  const y = (log: number) =>
    plotTop + ((logMax - Math.max(LOG_MIN, Math.min(logMax, log))) / (logMax - LOG_MIN)) * (axisY - plotTop);
  const decades = Array.from({ length: logMax - LOG_MIN }, (_, i) => logMax - i)
    .map((exponent) => ({ exponent, y: pixelCentre(y(exponent)) }));
  const labelled = decades.filter(({ exponent }) => exponent % LABELLED_DECADES === 0);
  const unlabelled = decades.filter(({ exponent }) => exponent % LABELLED_DECADES !== 0);

  const points = scf.trajectory.flatMap((point, index) =>
    point.deltaE === null ? [] : [{ index, x: x(index), y: y(Math.log10(point.deltaE)) }]);
  const trace = (run: typeof points) => run.map((point) => `${point.x},${point.y}`).join(" ");
  const activeDot = points.find((point) => point.index === activeIndex);
  const thresholdY = pixelCentre(y(Math.log10(scf.threshold)));
  // Neighbouring dots stay apart whatever the pitch.
  const dotRadius = Math.min(3, pitch * 0.36);
  const activeLabel = ko ? "현재" : "current";
  const activeLabelHalf = plotTextWidth(activeLabel, LABEL_LINE) / 2;
  // On the threshold line at its left end, where the curve is still decades above.
  const thresholdLabel = ko ? "계산 종료 기준" : "stopping threshold";
  const thresholdLabelLeft = PLOT_INSET.left + 8;
  const thresholdLabelY = thresholdY - 7;
  // The mark of the current update runs from its word down to the axis, and parts around the
  // threshold's label when it passes through it.
  const guideX = x(activeIndex);
  const guideFoot = axisY + LINE.thin;
  const guide =
    guideX > thresholdLabelLeft - PLOT_TICK.gap &&
    guideX < thresholdLabelLeft + plotTextWidth(thresholdLabel, LABEL_LINE) + PLOT_TICK.gap
      ? [[guideFoot, thresholdY], [thresholdLabelY - LABEL_LINE, guideTop]]
      : [[guideFoot, guideTop]];

  const convergenceChart = (
    <svg
      ref={chartSvgRef}
      className="block h-full w-full"
      role="img"
      aria-label={
        ko
          ? "전자 밀도를 반복 계산하면서 줄어드는 에너지 변화"
          : "Energy change shrinking as the electron density is recalculated"
      }
    >
      {/* The threshold rules its own row. */}
      <path
        d={labelled.filter((row) => row.y !== thresholdY)
          .map((row) => `M${PLOT_INSET.left + LINE.thin} ${row.y}H${plotRight}`).join("")}
        stroke={PLOT_COLORS.grid} strokeWidth={LINE.hair}
      />
      <path d={unlabelled.map((row) => `M${PLOT_INSET.left} ${row.y}h${-PLOT_TICK.minor}`).join("")}
            stroke={PLOT_COLORS.axis} strokeWidth={LINE.hair} />
      <path d={labelled.map((row) => `M${PLOT_INSET.left} ${row.y}h${-PLOT_TICK.major}`).join("")}
            stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
      {labelled.map((row) => (
        <text key={row.exponent} x={PLOT_INSET.left - PLOT_TICK.major - PLOT_TICK.gap}
              y={row.y + PLOT_CAP_HALF * PLOT_NUMERAL} textAnchor="end" className="type-mono-meta"
              fontSize={PLOT_NUMERAL} fill={PLOT_COLORS.axisLabel}>
          10{String(row.exponent).replace(/./g, (glyph) => (glyph === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(glyph)]))}
        </text>
      ))}
      <text x={PLOT_INSET.left - PLOT_TICK.major - PLOT_TICK.gap} y={labelY} textAnchor="end"
            className="type-mono-meta" fontSize={PLOT_NUMERAL} fill={PLOT_COLORS.axisLabel}>
        Ha
      </text>
      <line x1={PLOT_INSET.left + LINE.thin / 2} y1={pixelCentre(plotTop) - LINE.thin / 2}
            x2={PLOT_INSET.left + LINE.thin / 2} y2={axisY}
            stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
      <g transform={`translate(${PLOT_INSET.left} ${axisY})`}>
        <ScfAxis iterations={scf.trajectory.map((point) => point.iteration)} pitch={pitch}
                 activeIndex={activeIndex} activeColor={DONE} />
      </g>

      <line
        x1={PLOT_INSET.left + LINE.thin}
        y1={thresholdY}
        x2={plotRight}
        y2={thresholdY}
        stroke="#ef4444"
        strokeWidth={LINE.thin}
        strokeDasharray={fittedDash(plotRight - PLOT_INSET.left - LINE.thin, 5, 4)}
        opacity={0.7}
      />
      <text x={thresholdLabelLeft} y={thresholdLabelY} fill="light-dark(#b91c1c, #ef4444)"
            fontSize={LABEL_LINE} fontWeight="600">
        {thresholdLabel}
      </text>

      {guide.map(([from, to]) => (
        <line key={from} x1={guideX} y1={from} x2={guideX} y2={to} stroke={DONE} strokeWidth={LINE.thin}
              strokeDasharray={fittedDash(from - to, 4, 4)} opacity={0.6} />
      ))}
      <text
        x={clampNumber(guideX, PLOT_INSET.left + activeLabelHalf, chartBox.width - activeLabelHalf)}
        y={labelY}
        textAnchor="middle"
        fill="var(--lv-dft-text)"
        fontSize={LABEL_LINE}
        fontWeight="600"
      >
        {activeLabel}
      </text>

      {/* One trace in two colours that change hands at the current update. */}
      <polyline points={trace(points.filter((point) => point.index >= activeIndex))} fill="none"
                stroke={PENDING} strokeWidth={LINE.strong} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={trace(points.filter((point) => point.index <= activeIndex))} fill="none"
                stroke={DONE} strokeWidth={LINE.strong} strokeLinecap="round" strokeLinejoin="round" />
      {points.map((point) => (
        <circle key={point.index} cx={point.x} cy={point.y} r={dotRadius}
                fill={point.index <= activeIndex ? DONE : PENDING} />
      ))}
      {activeDot ? (
        <g>
          <circle cx={activeDot.x} cy={activeDot.y} r={5} fill="var(--card)"
                  stroke={DONE} strokeWidth={LINE.strong} />
          <circle cx={activeDot.x} cy={activeDot.y} r={2} fill={DONE} />
        </g>
      ) : null}
    </svg>
  );

  if (isMobile) {
    return (
      <MechanismPanel className={`dft-enter ${MULTISCALE_PANEL.mobileBand}`}>
        <div className="border-b border-lv-dft-line bg-lv-dft-wash px-4 py-3">
          <p className="text-base font-semibold text-lv-dft-text">
            {ko ? "전자 밀도 갱신과 에너지 변화" : "Density updates and energy change"}
          </p>
          <div className="mt-1 flex items-baseline justify-between gap-4 text-sm leading-5">
            <p className="text-muted-foreground">
              {ko
                ? "계산을 반복할수록 전자 밀도의 변화가 작아진다."
                : "As the calculation repeats, the electron density changes less and less."}
            </p>
            {/* Both states occupy the cell, so its width, and with it the wrapping beside it, does
                not change when a playing run reaches the last update. */}
            <p className="grid shrink-0 text-right font-semibold text-foreground">
              <span className={`col-start-1 row-start-1 ${converged ? "" : "invisible"}`}>
                {ko ? "기준 도달" : "threshold reached"}
              </span>
              <span className={`col-start-1 row-start-1 ${converged ? "invisible" : ""}`}>
                {ko ? "계산 중" : "calculating"}
              </span>
            </p>
          </div>
        </div>

        {/* The readout sits above the chart rather than beside it: 59 points need the full width. */}
        <div className="border-b border-border px-4 py-3">
          <p className="text-sm text-muted-foreground">
            {ko ? "에너지 변화" : "Energy change"}
            <span className="ml-2 text-base font-semibold text-lv-dft-text">
              {converged ? (ko ? "기준 미만" : "below threshold") : ko ? "기준 이상" : "above threshold"}
            </span>
          </p>
          <div className="mt-2 h-[8.5rem]">{convergenceChart}</div>
        </div>

        <div className="px-4 py-3">
          <p className="text-center text-base font-semibold text-foreground">
            {ko ? "추정한 밀도로 새 밀도를 계산하고 서로 비교한다." : "Calculate a new density from the estimated density and compare the two."}
          </p>
          <p className="mt-2 text-sm leading-5 text-muted-foreground">
            {ko
              ? "차이가 충분히 작아지면 계산을 끝낸다."
              : "The calculation stops when the difference is small enough."}
          </p>
        </div>
      </MechanismPanel>
    );
  }

  return (
    <MechanismPanel className={`dft-enter ${MULTISCALE_PANEL.desktopOverlay}`}>
      <MechanismHeader
        tone="sky"
        title={
          ko
            ? "전자 밀도 갱신과 에너지 변화"
            : "Density updates and energy change"
        }
        description={
          ko
            ? "반복할수록 이전 추정과 새 결과의 차이가 줄어든다."
            : "Each pass reduces the difference between the previous estimate and the new result."
        }
        aside={
          <span className={MULTISCALE_TYPE.description}>
            {converged ? (ko ? "기준 도달" : "THRESHOLD REACHED") : ko ? "계산 중" : "CALCULATING"}
          </span>
        }
      />

      <div className="grid lg:grid-cols-[minmax(24rem,1.08fr)_minmax(23rem,.92fr)]">
        <section className="bg-surface-sunken px-5 py-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h4 className="text-base font-semibold text-foreground">
                {ko ? "반복에 따른 에너지 변화" : "Energy change during iteration"}
              </h4>
              <p className="mt-1 text-sm text-muted-foreground">
                {ko ? "아래로 갈수록 변화가 작다" : "Lower on the chart means a smaller change"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">{ko ? "현재 상태" : "Current state"}</p>
              <p className="mt-1 text-base font-semibold text-lv-dft-text">
                {converged ? (ko ? "기준 미만" : "below threshold") : ko ? "기준 이상" : "above threshold"}
              </p>
            </div>
          </div>
          <div className="mt-2 h-[10.5rem]">{convergenceChart}</div>
        </section>

        <section className="flex flex-col justify-between border-t border-border bg-surface-sunken px-5 py-4 lg:border-l lg:border-t-0">
          <div>
            <p className="text-base font-semibold text-foreground">
              {ko ? "전자 밀도 갱신" : "Density update"}
            </p>
            <p className="mt-5 text-center text-lg font-semibold text-foreground">
              {ko ? "추정한 밀도로 새 밀도를 계산한다" : "Calculate a new density from the estimated density"}
            </p>
            <div className="mt-5 border-t border-lv-dft-line pt-4">
              <p className="text-base font-semibold text-lv-dft-text">
                {ko ? "이전 추정과 새 결과를 비교한다" : "Compare the previous estimate with the new result"}
              </p>
              <p className="mt-2 text-sm leading-5 text-muted-foreground">
                {ko
                  ? "두 값의 차이가 충분히 작아질 때까지 계산을 반복한다."
                  : "The calculation repeats until the two distributions are close enough."}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
            <p className="text-sm text-muted-foreground">
              {converged
                ? ko
                  ? "새 결과가 이전 추정과 충분히 가까워 계산을 끝낸다."
                  : "The new result is close enough to the previous estimate, so the calculation stops."
                : ko
                  ? "차이가 계산 종료 기준보다 커서 계산을 반복한다."
                  : "The two results still differ, so the calculation continues."}
            </p>
            <span className={`ml-4 shrink-0 text-sm font-semibold ${converged ? "text-lv-dft-text" : "text-muted-foreground"}`}>
              {converged ? (ko ? "수렴" : "CONVERGED") : ko ? "반복 중" : "ITERATING"}
            </span>
          </div>
        </section>
      </div>
    </MechanismPanel>
  );
}
