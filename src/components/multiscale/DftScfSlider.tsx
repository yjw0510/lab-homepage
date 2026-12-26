"use client";

import { Pause, Play } from "lucide-react";
import { LINE } from "@/lib/lineWeight";
import type { ScfConvergenceData, ScfSnapshotMeta } from "./dft/scfData";
import { EnergyValue, Formula } from "./EnergyValue";
import { stepNumeral } from "./pinnedStep";
import { scfStripGeometry } from "./scfStripGeometry";
import { useMeasuredBox } from "./useMeasuredBox";

/** Room left of the first update for the widest power of ten and 12px of clear space. */
const SCALE_WIDTH = 40;
/** Below the axis: 2px, a tick, the numerals and the panel's own margin. */
const AXIS_HEIGHT = 36;
/** The grip's horizontal strokes are as thick as its bar. */
const GRIP = LINE.bold;

const INK = "var(--lv-dft-text)";
const MARK = "var(--lv-dft)";
const CURSOR = "var(--primary)";

/**
 * The density updates as one instrument: the play button with the count, and the energy change of
 * every update drawn as the track of the slider that picks one.
 */
export function DftScfSlider({
  snapshots,
  value,
  lang,
  onChange,
  convergedFrom,
  convergence,
  playing,
  onTogglePlay,
  isMobile = false,
}: {
  snapshots: ScfSnapshotMeta[];
  value: number;
  lang: string;
  onChange: (nextIndex: number) => void;
  /** First snapshot whose energy change is below the run's stopping threshold (scf.json). */
  convergedFrom?: number;
  /** The run's energy changes. Without them the track shows its axis alone. */
  convergence: ScfConvergenceData | null;
  playing: boolean;
  /** Absent where the updates do not play by themselves, under reduced motion. */
  onTogglePlay?: () => void;
  isMobile?: boolean;
}) {
  const [plotRef, plot] = useMeasuredBox<HTMLDivElement>({ width: 720, height: 151 });

  if (snapshots.length <= 1) return null;

  const ko = lang === "ko";
  const count = snapshots.length;
  const last = count - 1;
  const trajectory = convergence?.trajectory ?? [];
  const threshold = convergence?.threshold;
  const converged = convergedFrom ?? last;

  // The panel's margins. On desktop the left one starts at the 1px line of the panel beside it.
  const margin = isMobile ? { left: 16, right: 16 } : { left: 24 - LINE.thin, right: 24 };
  const from = margin.left + SCALE_WIDTH;
  const to = plot.width - margin.right;
  const top = isMobile ? 40 : 44;
  const base = plot.height - AXIS_HEIGHT;
  const pixel = 1 / Math.max(1, Math.round(window.devicePixelRatio || 1));
  const { x, y, pitch, decades } = scfStripGeometry({ trajectory, count, from, to, top, base, pixel });

  const changes = snapshots.map((_, index) => trajectory[index]?.deltaE ?? null);
  const change = changes[value];
  const centre = x(value);
  // Half the grip's width. Neighbouring updates stay visible beside it.
  const half = Math.min(10, Math.round(pitch * 0.8));
  const isMajor = (index: number) =>
    index === 0 || index === last || snapshots[index].iteration % 10 === 0;
  const thresholdY = threshold === undefined ? null : Math.round(y(threshold)) + 0.5;
  const convergedChange = changes[converged] ?? null;

  // Read off the run, not off fixed thirds of the track. ORCA's energy tolerance (TolE 1e-8 Eh,
  // scf.json threshold) is first met at the final update, so only that update is called converged.
  const status =
    value === 0
      ? ko ? "초기 추정" : "Initial estimate"
      : value < converged
        ? ko ? "밀도 갱신 중" : "Updating density"
        : ko ? "수렴" : "Converged";
  const noChange = ko ? "이전 값 없음" : "No prior value";
  const name = ko ? "전자 밀도 갱신" : "Electron-density update";
  const energyName = ko ? "에너지 변화" : "Energy change";
  const valueText = `${ko ? "밀도" : "Update"} ${snapshots[value].iteration} / ${count}, ${status}, ${energyName} ${
    change === null ? noChange : `${Number(change.toPrecision(4))} Ha`
  }`;
  const toggleTitle = playing
    ? ko ? "밀도 갱신 일시 정지" : "Pause density updates"
    : ko ? "밀도 갱신 이어서 재생" : "Resume density updates";
  const Icon = playing ? Pause : Play;
  const icon = <Icon className={onTogglePlay ? "" : "text-border-strong"} size={20} strokeWidth={1.75} absoluteStrokeWidth />;
  const toggle = {
    type: "button",
    onClick: onTogglePlay,
    disabled: !onTogglePlay,
    title: toggleTitle,
    "aria-label": `${name}, ${toggleTitle}`,
    "aria-pressed": playing,
    "data-testid": "dft-scene-status",
  } as const;
  const TOGGLE =
    "bg-lv-dft-wash text-left text-lv-dft-text transition-colors enabled:hover:bg-lv-dft-line/50 focus-visible:outline-offset-[-4px]!";

  return (
    <div className="grid grid-rows-[auto_minmax(0,1fr)] min-[900px]:grid-cols-[25%_minmax(0,1fr)] min-[900px]:grid-rows-1">
      {isMobile ? (
        <button {...toggle} className={`flex h-12 items-center border-b border-lv-dft-line pl-3.5 pr-4 ${TOGGLE}`}>
          {icon}
          <span className="ml-3.5 text-sm font-semibold">{name}</span>
          <span className="ml-auto text-xs font-medium">{status}</span>
          <span className="type-mono-meta ml-3 text-[13px] text-foreground">
            {snapshots[value].iteration} / {count}
          </span>
        </button>
      ) : (
        <button {...toggle} className={`flex flex-col justify-between px-6 py-[18px] ${TOGGLE}`}>
          <span className="type-mono-meta text-xs leading-5">{name}</span>
          <span className="flex items-center gap-3">
            {icon}
            <span className="flex items-baseline gap-2 leading-9">
              <span className="type-quiet text-[1.75rem] leading-9 min-[1200px]:text-[37px]">
                {stepNumeral(snapshots[value].iteration)}
              </span>
              <span className="type-mono-meta text-[13px] leading-none text-muted-foreground">/ {count}</span>
            </span>
          </span>
          <span className="text-sm font-semibold leading-5">{status}</span>
        </button>
      )}

      <div
        ref={plotRef}
        className="@container relative border-lv-dft-line min-[900px]:border-l"
      >
        <div className="flex h-5 items-center whitespace-nowrap leading-5"
             style={{ marginTop: isMobile ? 10 : 12, marginLeft: margin.left, marginRight: margin.right }}>
          <span className="text-sm font-semibold">{energyName}</span>
          <span className="ml-3 hidden text-xs font-medium text-muted-foreground @min-[20rem]:inline">
            {ko ? "로그 눈금" : "log scale"}
          </span>
          <span className={`ml-9 hidden items-center gap-2 text-xs font-medium text-muted-foreground ${ko ? "@min-[28rem]:flex" : "@min-[34rem]:flex"}`}>
            <svg width={20} height={1} aria-hidden="true">
              <path d="M0 0.5H20" stroke={CURSOR} strokeWidth={LINE.thin} strokeDasharray="4 4" />
            </svg>
            {ko ? "계산 종료 기준" : "Stopping threshold"}
          </span>
          <span className="ml-auto">
            {change === null
              ? <span className="type-mono-meta text-[13px] text-lv-dft-text">{noChange}</span>
              : <EnergyValue energy={change} />}
          </span>
        </div>

        <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
          <g strokeWidth={LINE.hair} stroke="var(--border)">
            {decades.map((exponent) =>
              10 ** exponent === threshold ? null : (
                <path key={exponent} d={`M${from} ${y(10 ** exponent)}H${to}`} />
              ))}
          </g>
          {thresholdY === null ? null : (
            <path d={`M${from} ${thresholdY}H${to}`} stroke={CURSOR} strokeWidth={LINE.thin} strokeDasharray="4 4" />
          )}

          {/* One bar per update, in the level's line colour up to the one on screen. The first
              update has no earlier energy to differ from, so it has a place and no bar. */}
          {changes.map((deltaE, index) =>
            deltaE === null || index === value ? null : (
              <rect key={index} x={x(index) - LINE.strong / 2} y={y(deltaE)} width={LINE.strong} height={base - y(deltaE)}
                    fill={index < value ? "var(--lv-dft-line)" : "var(--border)"} />
            ))}
          <path
            d={changes
              .flatMap((deltaE, index) => (deltaE === null ? [] : [`${x(index)} ${y(deltaE)}`]))
              .map((point, i) => `${i ? "L" : "M"}${point}`)
              .join("")}
            fill="none" stroke={MARK} strokeWidth={LINE.strong} strokeLinecap="round" strokeLinejoin="round"
          />

          <g>
            {snapshots.map(({ iteration }, index) => {
              const major = isMajor(index);
              return (
                <g key={index}>
                  {index === value ? null : (
                    <rect x={Math.round((x(index) - 0.5) / pixel) * pixel} y={base + LINE.strong} width={LINE.thin} height={major ? 8 : 4}
                          fill={major ? "var(--muted-foreground)" : "var(--border-strong)"} />
                  )}
                  {major ? (
                    <text x={x(index)} y={base + 26} textAnchor="middle" className="type-mono-meta" fontSize={11}
                          fill={index === value ? INK : "var(--muted-foreground)"}>
                      {iteration}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
          {/* The axis closes on the grip from both sides. */}
          <rect x={from} y={base} width={Math.max(0, centre - half - from)} height={LINE.strong} fill={MARK} />
          <rect x={centre + half} y={base} width={Math.max(0, to - centre - half)} height={LINE.strong} fill="var(--border-strong)" />

          {/* From the threshold to the first change below it, wherever the grip is. */}
          {thresholdY === null || convergedChange === null ? null : (
            <path d={`M${x(converged)} ${thresholdY}h${Math.min(12, margin.right - 8)}V${y(convergedChange)}H${x(converged)}`}
                  fill="none" stroke={INK} strokeWidth={LINE.medium} />
          )}

          <g fill={CURSOR}>
            {change === null ? (
              <path d={`M${centre} ${top - 4}V${base}`} stroke={CURSOR} strokeWidth={LINE.thin} strokeDasharray="2 4" />
            ) : (
              <>
                <rect x={centre - LINE.bold / 2} y={y(change)} width={LINE.bold} height={base - y(change)} />
                <rect x={centre - 3} y={y(change) - 3} width={6} height={6} />
                <rect x={centre - LINE.strong / 2} y={top - GRIP} width={LINE.strong} height={Math.max(0, y(change) - top + GRIP)} />
              </>
            )}
            <rect x={centre - half} y={top - 2 * GRIP} width={2 * half} height={GRIP} />
            <rect x={centre - half} y={base} width={2 * half} height={GRIP} />
            <rect x={centre - LINE.strong / 2} y={base + GRIP} width={LINE.strong} height={6} />
          </g>
        </svg>

        {decades.map((exponent) => (
          <span
            key={exponent}
            aria-hidden="true"
            className="pointer-events-none absolute flex h-4 items-center"
            style={{
              right: plot.width - from + 12,
              top: y(10 ** exponent) - 8,
              color: 10 ** exponent === threshold ? INK : "var(--muted-foreground)",
            }}
          >
            <Formula latex={`10^{${exponent}}`} />
          </span>
        ))}

        {/* The input is the control and the drawing under it follows its value. A native thumb
            stops half its width short of either end, so the input overhangs the axis by that much
            and the thumb's centre runs from the first update to the last. A press on the thumb
            grabs it without moving it, so for a mouse the thumb is no wider than the space between
            two updates and a press on any other update goes there. */}
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={ko ? "전자 밀도 갱신 과정 살펴보기" : "Explore the electron-density update"}
          aria-valuetext={valueText}
          className="absolute m-0 cursor-ew-resize touch-pan-y appearance-none bg-transparent focus-visible:outline-offset-[-2px]! [--thumb:28px] pointer-fine:[--thumb:9px]
                     [&::-moz-range-thumb]:h-full [&::-moz-range-thumb]:w-[var(--thumb)] [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-transparent
                     [&::-moz-range-track]:bg-transparent
                     [&::-webkit-slider-runnable-track]:h-full
                     [&::-webkit-slider-thumb]:h-full [&::-webkit-slider-thumb]:w-[var(--thumb)] [&::-webkit-slider-thumb]:appearance-none"
          style={{
            left: `calc(${from}px - var(--thumb) / 2)`,
            width: `calc(${to - from}px + var(--thumb))`,
            top: top - 12,
            height: base - top + 28,
          }}
        />
      </div>
    </div>
  );
}
