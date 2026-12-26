import { LINE } from "@/lib/lineWeight";
import { PLOT_CAP_HALF, PLOT_COLORS, PLOT_INSET, PLOT_NUMERAL, PLOT_TICK } from "./PlotContainer";

/**
 * Distance between neighbouring density updates. The slider and the convergence plot under it are
 * equally wide and both place update i at PLOT_INSET.left + i × pitch, so one update is one
 * vertical line through the two. A whole number of px keeps the ticks evenly spaced and sharp.
 */
export function scfPitch(width: number, count: number) {
  return Math.max(1, Math.floor((width - PLOT_INSET.left - PLOT_INSET.right) / Math.max(1, count - 1)));
}

/** The run's first and last update and every tenth, unless its numeral would touch the last one. */
function isMajor(iteration: number, index: number, iterations: number[]) {
  const last = iterations[iterations.length - 1];
  return index === 0 || iteration === last || (iteration % 10 === 0 && last - iteration >= 5);
}

/**
 * The axis of density updates. Its origin is the left face of the first tick on the top face of
 * the line, and tick i is centred at i × pitch + 0.5.
 */
export function ScfAxis({
  iterations,
  pitch,
  activeIndex,
  activeColor,
}: {
  iterations: number[];
  pitch: number;
  activeIndex: number;
  activeColor: string;
}) {
  const x = (index: number) => index * pitch + 0.5;
  const top = LINE.thin;
  const majors = iterations.map((iteration, index) => isMajor(iteration, index, iterations));
  const ticks = (major: boolean) =>
    majors
      .flatMap((isMajorTick, index) =>
        isMajorTick === major
          ? [`M${x(index)} ${top}v${major ? PLOT_TICK.major : PLOT_TICK.minor}`]
          : [])
      .join("");

  return (
    <g>
      <line x1={0} y1={LINE.thin / 2} x2={x(iterations.length - 1) + 0.5} y2={LINE.thin / 2}
            stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
      <path d={ticks(false)} stroke={PLOT_COLORS.axis} strokeWidth={LINE.hair} />
      <path d={ticks(true)} stroke={PLOT_COLORS.axis} strokeWidth={LINE.thin} />
      <line x1={x(activeIndex)} y1={top} x2={x(activeIndex)} y2={top + PLOT_TICK.major}
            stroke={activeColor} strokeWidth={LINE.strong} shapeRendering="crispEdges" />
      {iterations.map((iteration, index) =>
        majors[index] ? (
          <text
            key={iteration}
            x={x(index)}
            y={top + PLOT_TICK.major + PLOT_TICK.gap + 2 * PLOT_CAP_HALF * PLOT_NUMERAL}
            textAnchor="middle"
            className="type-mono-meta"
            fontSize={PLOT_NUMERAL}
            fill={PLOT_COLORS.axisLabel}
          >
            {iteration}
          </text>
        ) : null)}
    </g>
  );
}
